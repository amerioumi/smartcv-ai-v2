import type { Metadata } from 'next';
import { PricingScreen } from '@/features/pricing/PricingScreen';

export const metadata: Metadata = { title: 'Tarifs et abonnements' };

export default function Page() {
  return <PricingScreen />;
}
