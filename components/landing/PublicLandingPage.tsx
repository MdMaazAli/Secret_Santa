'use client';

import React, { useCallback, useState } from 'react';
import { LandingHeader, type LandingSectionId } from './LandingHeader';
import { HeroSplitConsole } from './HeroSplitConsole';
import { InlineAuthOrSandboxBlock, type InlineAuthTab } from './InlineAuthOrSandboxBlock';
import { FeatureShowcaseGrid } from './FeatureShowcaseGrid';
/* Commented out to avoid repeating features across sections:
import { HowItWorksTimeline } from './HowItWorksTimeline';
import { LandingFaqSection } from './LandingFaqSection';
*/
import { PublicCloudPreview } from './PublicCloudPreview';
import { LandingDock } from './LandingDock';

interface PublicLandingPageProps {
  hasAmplifyOutputs: boolean;
  onEnterSandbox: () => void;
  onAuthSuccess: () => Promise<void>;
}

export function PublicLandingPage({
  hasAmplifyOutputs,
  onEnterSandbox,
  onAuthSuccess,
}: PublicLandingPageProps) {
  const [activeSection, setActiveSection] = useState<LandingSectionId>('overview');
  const [authTab, setAuthTab] = useState<InlineAuthTab>('signin');

  const jumpTo = useCallback((id: LandingSectionId) => {
    setActiveSection(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const focusAuthBlock = useCallback(
    (tab: 'signin' | 'signup') => {
      setAuthTab((prev) => (prev === 'confirm' ? 'confirm' : tab));
      jumpTo('entry-portal');
    },
    [jumpTo]
  );

  return (
    <div className="min-h-dvh flex flex-col pb-24">
      <LandingHeader
        activeSection={activeSection}
        onJumpTo={jumpTo}
        onFocusAuth={focusAuthBlock}
        onEnterSandbox={onEnterSandbox}
      />

      <main className="flex-1 max-w-[1380px] w-full mx-auto px-3 sm:px-6 pt-5 space-y-8">
        <HeroSplitConsole onFocusAuth={focusAuthBlock} />

        {/* Dedicated in-page div block for Sign In / Sign Up / Try Sandbox without changing / */}
        <InlineAuthOrSandboxBlock
          hasAmplifyOutputs={hasAmplifyOutputs}
          tab={authTab}
          onTabChange={setAuthTab}
          onAuthSuccess={onAuthSuccess}
          onEnterSandbox={onEnterSandbox}
        />

        <FeatureShowcaseGrid />

        {/* Commented out to avoid repeating features already covered above:
        <HowItWorksTimeline onFocusAuth={focusAuthBlock} />
        */}

        <PublicCloudPreview />

        {/* Commented out to avoid repeating features in FAQ form:
        <LandingFaqSection />
        */}
      </main>

      <LandingDock activeSection={activeSection} onJumpTo={jumpTo} />
    </div>
  );
}
