import { Heart } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { donationCopy, supportStatus } from '../i18n/donationCopy';

export default function DonationCard() {
  const { language } = useLanguage();
  return (
    <section aria-labelledby="donation-entry-title" className="mx-4 mt-10 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/10 bg-surface-container-low px-6 py-5">
      <Heart size={20} className="text-primary" aria-hidden="true" />
      <h2 id="donation-entry-title" className="font-semibold text-primary">{donationCopy[language].entry}</h2>
      <span lang="en" className="text-sm text-on-surface-variant">{supportStatus}</span>
    </section>
  );
}
