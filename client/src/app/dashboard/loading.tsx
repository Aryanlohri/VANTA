import { LoadingSphere } from '@/components/ui/LoadingSphere';

export default function DashboardLoading() {
  return (
    <div className="animate-in fade-in duration-300 min-h-[60vh] flex items-center justify-center">
      <LoadingSphere state="searching" size={64} label="Loading workspace..." />
    </div>
  );
}
