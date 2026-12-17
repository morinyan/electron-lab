import {
  Layers3,
  PanelsTopLeft,
  Monitor,
  Database,
  Globe2,
  Video,
  Activity,
  Package,
  ShieldCheck,
  FlaskConical,
  type LucideProps,
} from 'lucide-react';
const map = {
  fundamentals: Layers3,
  windows: PanelsTopLeft,
  desktop: Monitor,
  data: Database,
  network: Globe2,
  media: Video,
  performance: Activity,
  distribution: Package,
  security: ShieldCheck,
  advanced: FlaskConical,
};
export function CategoryIcon({ category, ...props }: LucideProps & { category: string }) {
  const Icon = map[category as keyof typeof map] || FlaskConical;
  return <Icon {...props} />;
}
