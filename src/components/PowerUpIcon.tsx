import {
  Bike,
  BookOpen,
  Brain,
  Building2,
  Clapperboard,
  Crown,
  FileText,
  Globe,
  Handshake,
  HeartHandshake,
  Lock,
  Megaphone,
  Mic,
  Music,
  Shield,
  Sparkles,
  Stethoscope,
  Users,
  Zap,
} from 'lucide-react';

interface PowerUpIconProps {
  iconKey: string;
  className?: string;
}

export function PowerUpIcon({ iconKey, className = 'w-4 h-4' }: PowerUpIconProps) {
  switch (iconKey) {
    case 'shield':
      return <Shield className={className} />;
    case 'handshake':
      return <Handshake className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'file':
      return <FileText className={className} />;
    case 'mic':
      return <Mic className={className} />;
    case 'lock':
      return <Lock className={className} />;
    case 'heart':
      return <HeartHandshake className={className} />;
    case 'megaphone':
      return <Megaphone className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'globe':
      return <Globe className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'crown':
      return <Crown className={className} />;
    case 'music':
      return <Music className={className} />;
    case 'stethoscope':
      return <Stethoscope className={className} />;
    case 'book':
      return <BookOpen className={className} />;
    case 'brain':
      return <Brain className={className} />;
    case 'clapperboard':
      return <Clapperboard className={className} />;
    case 'bike':
      return <Bike className={className} />;
    default:
      return <Zap className={className} />;
  }
}
