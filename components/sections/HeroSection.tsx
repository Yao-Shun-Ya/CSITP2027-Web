import type { ReactNode } from 'react';
import { Reveal } from '@/components/motion/Reveal';
import { Stagger, StaggerItem } from '@/components/motion/Stagger';
import { cn } from '@/components/ui/cn';

export interface HeroMetric {
  label: string;
  value: string;
  unit?: string;
  note?: string;
}

export interface HeroSectionProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  scene?: ReactNode;
  metrics?: HeroMetric[];
  className?: string;
}

/** 门面：左文右景。scene 是背景层，文字始终压在它上面并保持可读。 */
export function HeroSection({
  eyebrow,
  title,
  subtitle,
  actions,
  scene,
  metrics,
  className,
}: HeroSectionProps): ReactNode {
  return (
    <section className={cn('relative isolate overflow-hidden', className)}>
      {scene === undefined ? null : (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          {scene}
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8 lg:py-36">
        <Stagger className="flex max-w-3xl flex-col gap-6" step={0.08}>
          {eyebrow === undefined ? null : (
            <StaggerItem>
              <p className="eyebrow text-brand">{eyebrow}</p>
            </StaggerItem>
          )}

          <StaggerItem>
            <h1 className="font-serif text-4xl leading-[1.25] font-bold text-fg">
              {title}
            </h1>
          </StaggerItem>

          {subtitle === undefined ? null : (
            <StaggerItem>
              <p className="max-w-2xl text-base leading-relaxed text-fg-muted sm:text-lg">
                {subtitle}
              </p>
            </StaggerItem>
          )}

          {actions === undefined ? null : (
            <StaggerItem>
              <div className="flex flex-wrap items-center gap-3">{actions}</div>
            </StaggerItem>
          )}
        </Stagger>

        {metrics === undefined || metrics.length === 0 ? null : (
          <Reveal delay={0.25} className="mt-14">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {metrics.map((metric) => (
                <div key={metric.label} className="surface-card spotlight flex flex-col gap-1.5 p-4">
                  <dt className="eyebrow text-fg-subtle">
                    {metric.label}
                  </dt>
                  <dd className="flex items-baseline gap-1.5">
                    <span className="font-serif text-2xl font-bold text-fg tabular">{metric.value}</span>
                    {metric.unit === undefined ? null : (
                      <span className="text-xs text-fg-muted">{metric.unit}</span>
                    )}
                  </dd>
                  {metric.note === undefined ? null : (
                    <p className="text-xs leading-relaxed text-fg-muted">{metric.note}</p>
                  )}
                </div>
              ))}
            </dl>
          </Reveal>
        )}
      </div>
    </section>
  );
}
HeroSection.displayName = 'HeroSection';
