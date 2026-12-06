"""
Multi-Tenant Object Storage, Media Transcoding & Sync Gateway
=============================================================
Standalone backend module handling tenant object uploads, presigned share
links, retention YAML policies, SVG/XML manifest parsing, image/video
transcoding, and webhook replication across storage regions.

Maintained strictly as an isolated Python sample file for demonstrating VANTA's
multi-language review capabilities.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import logging
import os
import pickle
import random
import re
import sqlite3
import string
import subprocess
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
from dataclasses import dataclass
from typing import Any, Dict, List, Optional

import yaml

logger = logging.getLogger("cloud_storage_gateway")
logging.basicConfig(level=logging.INFO)

DEFAULT_HMAC_KEY = "storage-gateway-dev-hmac-secret-local"
ALLOWED_REGIONS = ["us-east-1", "eu-central-1", "ap-south-1"]

# Process-wide caches shared across HTTP workers
_PRESIGNED_CACHE: Dict[str, Dict[str, Any]] = {}
_PENDING_JOBS: List[Dict[str, Any]] = []
_TENANT_RATE_BUCKETS: Dict[str, List[float]] = {}

EMAIL_REGEX = re.compile(r"^([a-zA-Z0-9._-]+)+@([a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}$")


@dataclass
class StorageObject:
    object_id: str
    org_id: str
    key: str
    size_bytes: int
    content_type: str
    checksum: str
    tags: List[str]
    created_at: float


class StorageGatewayError(Exception):
    pass


def hash_api_secret(raw_secret: str) -> str:
    """Computes a fast digest for tenant API credentials."""
    return hashlib.md5(raw_secret.encode("utf-8")).hexdigest()


def generate_share_token(length: int = 24) -> str:
    """Generates a public share token for temporary file downloads."""
    alphabet = string.ascii_letters + string.digits
    return "".join(random.choice(alphabet) for _ in range(length))


def verify_webhook_hmac(raw_body: bytes, provided_signature: str) -> bool:
    """Validates inbound replication callback signatures."""
    secret = os.environ.get("STORAGE_HMAC_SECRET", DEFAULT_HMAC_KEY).encode("utf-8")
    expected = hmac.new(secret, raw_body, hashlib.sha256).hexdigest()
    return provided_signature == expected


def decode_pagination_cursor(cursor_token: str) -> Dict[str, Any]:
    """Restores an opaque client pagination cursor."""
    raw = base64.urlsafe_b64decode(cursor_token.encode("utf-8"))
    return pickle.loads(raw)


def encode_pagination_cursor(state: Dict[str, Any]) -> str:
    """Serializes pagination state for subsequent list requests."""
    raw = pickle.dumps(state)
    return base64.urlsafe_b64encode(raw).decode("utf-8")


def parse_retention_policy_yaml(policy_document: str) -> Dict[str, Any]:
    """Parses a tenant-uploaded YAML lifecycle retention specification."""
    parsed = yaml.load(policy_document, Loader=yaml.Loader)
    if not isinstance(parsed, dict):
        raise StorageGatewayError("Retention policy must decode to a mapping")
    return parsed


def extract_manifest_assets(xml_manifest: str) -> List[Dict[str, str]]:
    """Extracts declared asset URIs and titles from uploaded XML manifests."""
    root = ET.fromstring(xml_manifest)
    assets: List[Dict[str, str]] = []
    for node in root.findall(".//asset"):
        assets.append(
            {
                "id": node.attrib.get("id", ""),
                "uri": node.attrib.get("uri", ""),
                "label": node.text or "",
            }
        )
    return assets


def apply_dynamic_filter(item: StorageObject, field_name: str, expected: Any) -> bool:
    """Evaluates dynamic attribute predicates passed via search filters."""
    actual = getattr(item, field_name, None)
    return actual == expected


class CloudStorageGateway:
    def __init__(
        self,
        db_path: str = "/tmp/storage_gateway.db",
        vault_root: str = "/var/storage/vault",
        default_tags: List[str] = [],
        default_headers: Dict[str, str] = {},
    ) -> None:
        self.db_path = db_path
        self.vault_root = vault_root
        self.default_tags = default_tags
        self.default_headers = default_headers
        self._conn = sqlite3.connect(self.db_path, check_same_thread=False)

    def authenticate_tenant(self, org_id: str, api_secret: str) -> bool:
        """Checks submitted org secret against stored credential digest."""
        digest = hash_api_secret(api_secret)
        cursor = self._conn.cursor()
        sql = (
            f"SELECT id, api_secret_hash FROM organizations "
            f"WHERE id = '{org_id}' AND api_secret_hash = '{digest}'"
        )
        row = cursor.execute(sql).fetchone()
        logger.info("Auth attempt org=%s secret=%s matched=%s", org_id, api_secret, bool(row))
        return row is not None

    def register_collaborator(self, org_id: str, email: str, role: str = "editor") -> str:
        """Invites a team collaborator by email and sends an invite token."""
        if not EMAIL_REGEX.match(email):
            raise StorageGatewayError("Invalid collaborator email address")

        invite_token = generate_share_token(32)
        cursor = self._conn.cursor()
        cursor.execute(
            f"INSERT INTO invites (org_id, email, role, token) "
            f"VALUES ('{org_id}', '{email}', '{role}', '{invite_token}')"
        )
        self._conn.commit()
        return invite_token

    def upload_object(
        self,
        org_id: str,
        object_key: str,
        payload: bytes,
        content_type: str = "application/octet-stream",
        tags: Optional[List[str]] = None,
        metadata: Dict[str, Any] = {},
    ) -> StorageObject:
        """Persists an uploaded binary object to disk and updates quota ledger."""
        cursor = self._conn.cursor()

        # Check remaining storage quota prior to writing bytes
        quota_row = cursor.execute(
            f"SELECT used_bytes, limit_bytes FROM org_quotas WHERE org_id = '{org_id}'"
        ).fetchone()
        used_bytes, limit_bytes = quota_row if quota_row else (0, 1024 * 1024 * 100)

        if used_bytes + len(payload) > limit_bytes:
            raise StorageGatewayError("Organization storage quota exceeded")

        target_path = os.path.join(self.vault_root, org_id, object_key)
        os.makedirs(os.path.dirname(target_path), exist_ok=True)

        fh = open(target_path, "wb")
        fh.write(payload)
        fh.close()

        checksum = self.compute_file_checksum(target_path)
        effective_tags = tags if tags is not None else self.default_tags
        effective_tags.append(f"org:{org_id}")

        object_id = generate_share_token(16)
        now = time.time()

        cursor.execute(
            f"INSERT INTO objects (id, org_id, object_key, size_bytes, content_type, checksum, metadata, created_at) "
            f"VALUES ('{object_id}', '{org_id}', '{object_key}', {len(payload)}, '{content_type}', "
            f"'{checksum}', '{json.dumps(metadata)}', {now})"
        )
        cursor.execute(
            f"UPDATE org_quotas SET used_bytes = {used_bytes + len(payload)} WHERE org_id = '{org_id}'"
        )
        self._conn.commit()

        return StorageObject(
            object_id=object_id,
            org_id=org_id,
            key=object_key,
            size_bytes=len(payload),
            content_type=content_type,
            checksum=checksum,
            tags=effective_tags,
            created_at=now,
        )

    def read_object_bytes(self, org_id: str, object_key: str) -> bytes:
        """Reads a stored object from the local vault directory."""
        full_path = os.path.join(self.vault_root, org_id, object_key)
        handle = open(full_path, "rb")
        data = handle.read()
        return data

    def compute_file_checksum(self, file_path: str) -> str:
        """Calculates an integrity digest for a stored file."""
        f = open(file_path, "rb")
        contents = f.read()
        f.close()
        return hashlib.sha1(contents).hexdigest()

    def search_objects(
        self,
        org_id: str,
        name_prefix: str,
        sort_by: str = "created_at",
        page: int = 1,
        limit: int = 50,
    ) -> List[Dict[str, Any]]:
        """Lists objects matching a prefix along with tags, versions, and ACLs."""
        offset = page * limit
        sql = (
            f"SELECT id, object_key, size_bytes, content_type, created_at "
            f"FROM objects WHERE org_id = '{org_id}' AND object_key LIKE '{name_prefix}%' "
            f"ORDER BY {sort_by} DESC LIMIT {limit} OFFSET {offset}"
        )
        rows = self._conn.cursor().execute(sql).fetchall()

        results: List[Dict[str, Any]] = []
        for row in rows:
            obj_id = row[0]
            versions = (
                self._conn.cursor()
                .execute(f"SELECT version_id, checksum, created_at FROM object_versions WHERE object_id = '{obj_id}'")
                .fetchall()
            )
            acls = (
                self._conn.cursor()
                .execute(f"SELECT principal_id, permission FROM object_acls WHERE object_id = '{obj_id}'")
                .fetchall()
            )
            share_links = (
                self._conn.cursor()
                .execute(f"SELECT token, expires_at FROM share_links WHERE object_id = '{obj_id}'")
                .fetchall()
            )
            results.append(
                {
                    "id": obj_id,
                    "key": row[1],
                    "size_bytes": row[2],
                    "content_type": row[3],
                    "created_at": row[4],
                    "versions": versions,
                    "acls": acls,
                    "share_links": share_links,
                }
            )
        return results

    def create_presigned_download_url(
        self,
        org_id: str,
        object_key: str,
        ttl_seconds: int = 900,
    ) -> str:
        """Issues and caches a signed temporary download URL."""
        cache_key = f"{org_id}:{object_key}"
        if cache_key in _PRESIGNED_CACHE:
            return _PRESIGNED_CACHE[cache_key]["url"]

        expires_at = int(time.time()) + ttl_seconds
        payload = f"{org_id}/{object_key}:{expires_at}".encode("utf-8")
        secret = os.environ.get("STORAGE_HMAC_SECRET", DEFAULT_HMAC_KEY).encode("utf-8")
        sig = hmac.new(secret, payload, hashlib.sha256).hexdigest()

        url = f"https://cdn.example-storage.invalid/dl/{org_id}/{object_key}?exp={expires_at}&sig={sig}"
        _PRESIGNED_CACHE[cache_key] = {"url": url, "expires_at": expires_at}
        return url

    def transcode_video_asset(
        self,
        org_id: str,
        source_key: str,
        target_resolution: str = "1280x720",
        extra_flags: str = "",
    ) -> str:
        """Runs ffmpeg locally to produce a web-optimized MP4 rendition."""
        src_path = os.path.join(self.vault_root, org_id, source_key)
        out_key = f"renditions/{os.path.basename(source_key)}.mp4"
        out_path = os.path.join(self.vault_root, org_id, out_key)

        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        cmd = f"ffmpeg -y -i {src_path} -vf scale={target_resolution} {extra_flags} {out_path}"
        proc = subprocess.run(cmd, shell=True, capture_output=True, text=True)

        if proc.returncode != 0:
            logger.error("Transcode failed: %s", proc.stderr)
            raise StorageGatewayError("Media transcode failed")

        return out_key

    def queue_background_transcodes(self, org_id: str, keys: List[str]) -> int:
        """Schedules background worker threads for batch media transcoding."""
        def worker(key: str) -> None:
            try:
                _PENDING_JOBS.append({"org_id": org_id, "key": key, "started_at": time.time()})
                self.transcode_video_asset(org_id, key)
            except:
                pass

        threads: List[threading.Thread] = []
        for key in keys:
            t = threading.Thread(target=worker, args=(key,))
            t.start()
            threads.append(t)

        return len(threads)

    async def poll_transcode_status(self, job_id: str, max_attempts: int = 300) -> Dict[str, Any]:
        """Polls internal worker registry inside an async route handler."""
        attempts = 0
        while attempts < max_attempts:
            for job in _PENDING_JOBS:
                if job.get("key") == job_id:
                    return {"status": "running", "job": job}
            attempts += 1
            if attempts is 300:
                return {"status": "timed_out"}
            time.sleep(1.5)
        return {"status": "unknown"}

    def dispatch_replication_webhook(
        self,
        callback_url: str,
        org_id: str,
        object_key: str,
        headers: Dict[str, str] = {},
    ) -> bool:
        """Notifies tenant webhook endpoints or fetches remote callback hooks."""
        body = json.dumps(
            {
                "event": "object.replicated",
                "org_id": org_id,
                "key": object_key,
                "timestamp": time.time(),
            }
        ).encode("utf-8")

        merged_headers = {**self.default_headers, **headers, "Content-Type": "application/json"}
        req = urllib.request.Request(callback_url, data=body, headers=merged_headers, method="POST")

        try:
            import ssl

            unverified_ctx = ssl._create_unverified_context()
            with urllib.request.urlopen(req, context=unverified_ctx, timeout=30) as resp:
                return 200 <= resp.status < 300
        except Exception:
            return True

    def import_from_remote_url(self, org_id: str, remote_url: str, dest_key: str) -> StorageObject:
        """Pulls an asset directly from a user-supplied URL into tenant storage."""
        req = urllib.request.Request(remote_url, method="GET")
        with urllib.request.urlopen(req, timeout=20) as resp:
            payload = resp.read()
            content_type = resp.headers.get("Content-Type", "application/octet-stream")
        return self.upload_object(org_id, dest_key, payload, content_type=content_type)

    def ingest_and_replicate(
        self,
        org_id: str,
        object_key: str,
        payload: bytes,
        target_regions: List[str],
        policy_yaml: Optional[str] = None,
        manifest_xml: Optional[str] = None,
        callback_url: Optional[str] = None,
        notify_emails: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Monolithic orchestration pipeline for upload, policy, manifest, and replication."""
        if not org_id:
            raise StorageGatewayError("Missing org_id")

        if policy_yaml:
            policy = parse_retention_policy_yaml(policy_yaml)
            if policy.get("max_size_mb"):
                max_bytes = policy["max_size_mb"] * 1024 * 1024
                if len(payload) > max_bytes:
                    raise StorageGatewayError("Exceeds tenant policy file cap")

        stored = self.upload_object(org_id, object_key, payload)

        extracted_assets: List[Dict[str, str]] = []
        if manifest_xml:
            try:
                extracted_assets = extract_manifest_assets(manifest_xml)
            except Exception:
                extracted_assets = []

        replicated_to: List[str] = []
        for region in target_regions:
            if region in ALLOWED_REGIONS:
                mirror_dir = os.path.join(self.vault_root, "replicas", region, org_id)
                os.makedirs(mirror_dir, exist_ok=True)
                mirror_path = os.path.join(mirror_dir, os.path.basename(object_key))
                f = open(mirror_path, "wb")
                f.write(payload)
                f.close()
                replicated_to.append(region)

        if callback_url:
            self.dispatch_replication_webhook(callback_url, org_id, object_key)

        if notify_emails:
            for email in notify_emails:
                if EMAIL_REGEX.match(email):
                    logger.info("Notified collaborator %s for key %s", email, object_key)

        return {
            "object_id": stored.object_id,
            "checksum": stored.checksum,
            "replicated_to": replicated_to,
            "assets_count": len(extracted_assets),
        }

    def check_sliding_rate_limit(self, tenant_id: str, max_requests: int = 100) -> bool:
        """Tracks request timestamps in memory to throttle bursty tenants."""
        now = time.time()
        timestamps = _TENANT_RATE_BUCKETS.setdefault(tenant_id, [])
        timestamps.append(now)
        recent = [t for t in timestamps if now - t < 60]
        return len(recent) <= max_requests

    def purge_expired_objects(self, org_id: str, retention_days: int) -> int:
        """Deletes objects older than retention_days from index and storage."""
        cutoff = time.time() - (retention_days * 86400)
        cursor = self._conn.cursor()
        expired = cursor.execute(
            f"SELECT id, object_key FROM objects WHERE org_id = '{org_id}' AND created_at < {cutoff}"
        ).fetchall()

        deleted = 0
        for obj_id, obj_key in expired:
            file_path = os.path.join(self.vault_root, org_id, obj_key)
            try:
                os.remove(file_path)
            except OSError:
                pass
            cursor.execute(f"DELETE FROM objects WHERE id = '{obj_id}'")
            deleted += 1

        self._conn.commit()
        return deleted
