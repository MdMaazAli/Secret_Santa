'use client';

import React, { createContext, useContext } from 'react';
import { Amplify } from 'aws-amplify';
import { AmbientProvider } from '@/components/layout/AmbientCanvases';

interface AmplifyRuntimeContextValue {
  hasAmplifyOutputs: boolean;
}

const AmplifyRuntimeContext = createContext<AmplifyRuntimeContextValue>({
  hasAmplifyOutputs: false,
});

export function useAmplifyRuntime() {
  return useContext(AmplifyRuntimeContext);
}

let lastConfiguredHash: string | null = null;

function ensureAmplifyConfigured(outputs: Record<string, unknown> | null): boolean {
  if (!outputs || Object.keys(outputs).length === 0) return false;
  const hash = JSON.stringify(outputs);
  if (lastConfiguredHash !== hash) {
    Amplify.configure(outputs as Parameters<typeof Amplify.configure>[0], { ssr: true });
    lastConfiguredHash = hash;
  }
  return true;
}

export function Providers({
  initialOutputs,
  children,
}: {
  initialOutputs: Record<string, unknown> | null;
  children: React.ReactNode;
}) {
  const hasOutputs = ensureAmplifyConfigured(initialOutputs);

  return (
    <AmplifyRuntimeContext.Provider value={{ hasAmplifyOutputs: hasOutputs }}>
      <AmbientProvider>{children}</AmbientProvider>
    </AmplifyRuntimeContext.Provider>
  );
}
