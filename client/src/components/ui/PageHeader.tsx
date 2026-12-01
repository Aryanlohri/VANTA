import { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { ShimmerText } from './ShimmerText';

interface PageHeaderProps {
  title: string;
  subtitle?: string | ReactNode;
  action?: ReactNode;
  className?: string;
}

export function PageHeader({ title, subtitle, action, className }: PageHeaderProps) {
  return (
    <div className={cn("mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4", className)}>
      <div>
        <h1 className="metal-h1 text-2xl"><ShimmerText delay={0}>{title}</ShimmerText></h1>
        {subtitle && (
          <p className="metal-body text-sm mt-1">{subtitle}</p>
        )}
      </div>
      {action && (
        <div className="shrink-0">
          {action}
        </div>
      )}
    </div>
  );
}
