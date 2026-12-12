import React from 'react';
import { Check, XCircle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface WorkflowStep {
    key: string;
    label: string;
    shortLabel?: string;
}

export interface WorkflowStepperProps {
    steps: WorkflowStep[];
    currentStepIndex: number; // 0-based active/completed index; -1 if terminal rejected/cancelled
    title?: string;
    statusNote?: string;
    terminalState?: {
        tone: 'danger' | 'warning' | 'neutral';
        label: string;
        description?: string;
    } | null;
    className?: string;
}

export function WorkflowStepper({
    steps,
    currentStepIndex,
    title = 'Tahapan Proses',
    statusNote,
    terminalState,
    className,
}: WorkflowStepperProps) {
    if (terminalState) {
        const toneClasses = {
            danger: 'border-red-200 bg-red-50/70 text-red-900 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200',
            warning: 'border-orange-200 bg-orange-50/70 text-orange-900 dark:border-orange-900/70 dark:bg-orange-950/30 dark:text-orange-200',
            neutral: 'border-border bg-muted/50 text-foreground',
        }[terminalState.tone];

        return (
            <div className={cn('rounded-xl border p-3.5 sm:p-4 flex items-start gap-3', toneClasses, className)}>
                {terminalState.tone === 'neutral' ? (
                    <RotateCcw className="size-4.5 shrink-0 mt-0.5 text-muted-foreground" />
                ) : (
                    <XCircle className="size-4.5 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                    <p className="text-xs font-bold">{terminalState.label}</p>
                    {terminalState.description && (
                        <p className="text-xs opacity-90 mt-0.5 leading-relaxed">{terminalState.description}</p>
                    )}
                </div>
            </div>
        );
    }

    const totalSteps = steps.length;
    const clampedCurrent = Math.max(0, Math.min(totalSteps - 1, currentStepIndex));

    return (
        <div className={cn('rounded-xl border border-border bg-card p-3.5 sm:p-4 shadow-xs', className)}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-foreground">{title}</span>
                <span className="text-xs text-muted-foreground">
                    {statusNote ?? `Tahap ${clampedCurrent + 1} dari ${totalSteps}`}
                </span>
            </div>

            <ol
                className="grid gap-2 sm:gap-3"
                style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}
            >
                {steps.map((step, idx) => {
                    const isCompleted = idx < clampedCurrent || clampedCurrent === totalSteps - 1;
                    const isCurrent = idx === clampedCurrent && clampedCurrent < totalSteps - 1;
                    const isReached = idx <= clampedCurrent;

                    return (
                        <li key={step.key} className="flex flex-col gap-1.5 min-w-0">
                            <div
                                className={cn(
                                    'h-1.5 rounded-full transition-colors',
                                    isReached ? 'bg-primary' : 'bg-muted'
                                )}
                            />
                            <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                    className={cn(
                                        'size-5 rounded-full text-[11px] font-bold inline-flex items-center justify-center shrink-0 transition-colors',
                                        isCompleted
                                            ? 'bg-emerald-600 text-white dark:bg-emerald-500'
                                            : isCurrent
                                              ? 'bg-primary text-primary-foreground ring-2 ring-primary/25'
                                              : 'bg-muted text-muted-foreground'
                                    )}
                                >
                                    {isCompleted ? <Check className="size-3 stroke-[2.75]" /> : idx + 1}
                                </span>
                                <span
                                    className={cn(
                                        'text-xs truncate',
                                        isCurrent
                                            ? 'font-bold text-foreground'
                                            : isReached
                                              ? 'font-medium text-foreground'
                                              : 'text-muted-foreground'
                                    )}
                                    title={step.label}
                                >
                                    <span className="hidden sm:inline">{step.label}</span>
                                    <span className="sm:hidden">{step.shortLabel ?? step.label}</span>
                                </span>
                            </div>
                        </li>
                    );
                })}
            </ol>
        </div>
    );
}
