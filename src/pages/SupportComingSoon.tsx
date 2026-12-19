import { ChristmasTrim } from '../christmas/ChristmasTrim';
import { useLanguage } from '../context/LanguageContext';
import { donationCopy, supportStatus } from '../i18n/donationCopy';

export default function SupportComingSoon({ onHome }: { onHome: () => void }) {
  const { language } = useLanguage();
  const copy = donationCopy[language];
  return (
    <main className="mx-auto max-w-xl px-6 py-20 text-center">
      <ChristmasTrim standalone />
      <h1 className="text-3xl font-bold text-primary">{copy.entry}</h1>
      <p lang="en" className="mt-3 text-on-surface-variant">{supportStatus}</p>
      <button type="button" onClick={onHome} className="mt-6 rounded-lg bg-primary px-4 py-2 text-white">
        {copy.back}
      </button>
    </main>
  );
}
