import { useCallback, useEffect, useRef, useState } from 'react';
import { AdminPortalModal } from './components/AdminPortalModal';
import { FacilitiesSection } from './components/FacilitiesSection';
import { FeedbackSection } from './components/FeedbackSection';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { MemberPortalModal } from './components/MemberPortalModal';
import { MobileActionBar } from './components/MobileActionBar';
import { Navbar } from './components/Navbar';
import { PlansSection } from './components/PlansSection';
import { ReviewsGallerySection } from './components/ReviewsGallerySection';
import { ScheduleSection } from './components/ScheduleSection';
import { TrainersSection } from './components/TrainersSection';
import { TrialAndContactSection } from './components/TrialAndContactSection';
import { useGymStore } from './utils/gymStore';

/**
 * Root application shell for The Muscle Garage.
 * Orchestrates all public gym sections, interactive Member Reviews & Feedback,
 * Member Login Portal, PIN-protected Admin Panel, and the Google Maps quota banner.
 */
export default function App() {
  const trialNameInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedPlanInterest, setSelectedPlanInterest] = useState('');
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [memberPortalOpen, setMemberPortalOpen] = useState(false);
  const [adminPortalOpen, setAdminPortalOpen] = useState(false);

  const gymStore = useGymStore();

  useEffect(() => {
    const handleQuotaExceeded = () => {
      setMapsQuotaExceeded(true);
    };
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const scrollToTrialForm = useCallback(() => {
    const target = document.getElementById('free-trial');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    window.setTimeout(() => {
      trialNameInputRef.current?.focus({ preventScroll: true });
    }, 450);
  }, []);

  const handleSelectPlanForTrial = useCallback(
    (planLabel: string) => {
      setSelectedPlanInterest(planLabel);
      scrollToTrialForm();
    },
    [scrollToTrialForm]
  );

  return (
    <div className="min-h-screen bg-[#0A0A0B] text-[#FAFAFA]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar
        onBookTrialClick={scrollToTrialForm}
        onMemberLoginClick={() => setMemberPortalOpen(true)}
      />

      <main>
        <HeroSection onBookTrialClick={scrollToTrialForm} />
        <FacilitiesSection />
        <PlansSection onSelectPlanForTrial={handleSelectPlanForTrial} />
        <ScheduleSection />
        <TrainersSection />
        <ReviewsGallerySection />
        <FeedbackSection
          reviews={gymStore.reviews}
          requireApproval={gymStore.requireReviewApproval}
          onSubmitReview={gymStore.submitReview}
        />
        <TrialAndContactSection
          nameInputRef={trialNameInputRef}
          selectedPlanInterest={selectedPlanInterest}
          onClearPlanInterest={() => setSelectedPlanInterest('')}
          onEnquirySubmitted={gymStore.addEnquiry}
        />
      </main>

      <Footer onAdminLoginClick={() => setAdminPortalOpen(true)} />
      <MobileActionBar onBookTrialClick={scrollToTrialForm} />

      <MemberPortalModal
        isOpen={memberPortalOpen}
        onClose={() => setMemberPortalOpen(false)}
        members={gymStore.members}
        authenticateMember={gymStore.authenticateMember}
      />

      <AdminPortalModal
        isOpen={adminPortalOpen}
        onClose={() => setAdminPortalOpen(false)}
        store={gymStore}
      />
    </div>
  );
}
