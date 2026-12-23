import React, { useState, useEffect, useRef, useCallback } from 'react';
import { StoreUser, UserRole, PlatformLegalConfig } from '../../types';
import { playCashChime, playValidationBeep, playTapBeep, playCancelSound } from '../../utils/audio';
import { 
  loginWithEmail, 
  registerWithEmail, 
  resendVerificationEmail, 
  verifyEmailConfirmationStatus,
  signInWithGoogle, 
  resetPasswordEmail,
  updateUserPassword,
  logoutUser,
  getSupabaseCurrentUser,
  AUTH_BROADCAST_CHANNEL,
} from '../../services/supabaseAuthService';
import { supabase } from '../../lib/supabase';
import { saveUserProfile, getUserProfile, subscribeToPlatformLegal, DEFAULT_PLATFORM_LEGAL } from '../../utils/supabaseDataService';
import { hashMasterPin, generateStoreUniqueId } from '../../utils/managerSecurityService';
import { syncAuthProfileWithSupabase } from '../../services/authProfileSyncService';
import { LegalDocModal } from '../../components/common/LegalDocModal';
import { ConciergeStoreRequestModal } from '../../components/common/ConciergeStoreRequestModal';
import { NanasoreLogo } from '../../components/common/NanasoreLogo';
import { 
  ShieldCheck, 
  Rocket,
  CheckCircle2, 
  ArrowRight,
  ArrowLeft,
  User,
  Phone,
  KeyRound,
  Zap,
  Lock,
  Mail,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  CreditCard,
  Building2,
  Globe,
  Store,
  LayoutTemplate,
  Headphones,
  ShoppingBag,
  Wrench,
  Sprout,
  Laptop,
  Tv
} from 'lucide-react';
import { TurnstileWidget } from '../../components/auth/TurnstileWidget';

interface WelcomeAuthScreenProps {
  onLoginSuccess: (user: StoreUser) => void;
  onContinueDemo: () => void;
  onOpenSaasAdmin?: () => void;
  onOpenSecretAdminModal?: () => void;
  onBack?: () => void;
  initialPlan?: string;
}

type ScreenStep = 
  | 'LOGIN'               // Connexion Email / Mot de passe
  | 'REGISTER'            // Inscription Email / Mot de passe (Nom, WhatsApp, Email, Pass)
  | 'EMAIL_VERIFICATION'  // Sas de vérification email
  | 'PIN_SETUP'           // Configuration obligatoire du Master PIN de sécurité
  | 'RESET_PASSWORD';     // Définition du nouveau mot de passe suite au lien reçu par email

import { ALL_WORLD_COUNTRIES, CountryCodeOption } from '../../utils/worldCountries';

const COUNTRY_DIAL_OPTIONS: CountryCodeOption[] = ALL_WORLD_COUNTRIES;

interface CarouselSlide {
  badge: string;
  badgeIcon: React.ReactNode;
  title: string;
  subtitle: string;
  steps: Array<{ title: string; desc: string }>;
  highlight: string;
}

const CAROUSEL_SLIDES: CarouselSlide[] = [
  {
    badge: 'Étape 1 • Inscription Simple',
    badgeIcon: <Rocket className="w-3.5 h-3.5 text-amber-300" />,
    title: 'Créez votre compte en 30 secondes',
    subtitle: 'La procédure la plus fluide d’Afrique de l’Ouest sans paperasse ni carte bancaire.',
    steps: [
      { title: '1. Identité Rapide', desc: 'Votre Nom, Email et Numéro WhatsApp suffisent pour démarrer.' },
      { title: '2. Zéro Justificatif', desc: 'Aucun document RCCM exigé à l’entrée, accès immédiat garanti.' },
      { title: '3. Master PIN Protégé', desc: 'Un code secret à 4 chiffres pour sceller vos données et actions.' }
    ],
    highlight: 'Sans KYC obligatoire à l’entrée • 100% Gratuit'
  },
  {
    badge: 'Étape 2 • Quartier Général',
    badgeIcon: <Layers className="w-3.5 h-3.5 text-blue-300" />,
    title: 'Tableau de Bord Unifié & 37+ Modules',
    subtitle: 'Explorez librement toutes les fonctionnalités et l’Omnibar de recherche universelle.',
    steps: [
      { title: '1. Navigation Universelle', desc: 'Recherchez et parcourez les 37+ modules via l’Omnibar (Ctrl + K).' },
      { title: '2. Mode Démo & Lecture', desc: 'Testez l’ensemble des interfaces métiers en visualisation gratuite.' },
      { title: '3. Activation à la Carte', desc: 'Activez vos outils avancés uniquement quand votre activité le demande.' }
    ],
    highlight: 'Mode Démo & Lecture inclus pour tout utilisateur'
  },
  {
    badge: 'Étape 3 • Zéro Commission',
    badgeIcon: <CreditCard className="w-3.5 h-3.5 text-emerald-300" />,
    title: 'Encaissements Directs 0% Commission',
    subtitle: 'Conservez 100% de vos marges avec vos moyens de paiement locaux favoris.',
    steps: [
      { title: '1. Mobile Money Direct', desc: 'Orange Money, Moov, Wave, MTN MoMo connectés en direct.' },
      { title: '2. Portefeuille Wallet', desc: 'Payez les modules à l’usage directement depuis votre solde.' },
      { title: '3. Retraits Immédiats', desc: 'Vos fonds transférés instantanément sur votre compte sans délai.' }
    ],
    highlight: '0% de commission garantie sur vos encaissements directs'
  }
];

export const WelcomeAuthScreen: React.FC<WelcomeAuthScreenProps> = ({
  onLoginSuccess,
  onContinueDemo,
  onOpenSaasAdmin,
  onOpenSecretAdminModal,
  onBack,
  initialPlan,
}) => {
  const [step, setStep] = useState<ScreenStep>(() => {
    try {
      if (initialPlan) return 'REGISTER';
      if (typeof window !== 'undefined') {
        const path = window.location.pathname.toLowerCase();
        const params = new URLSearchParams(window.location.search);
        const intent = (params.get('intent') || params.get('mode') || '').toLowerCase();
        if (
          path.startsWith('/register') ||
          path.startsWith('/signup') ||
          intent === 'vendor' ||
          intent === 'partner' ||
          intent === 'ambassador' ||
          intent === 'register' ||
          intent === 'signup'
        ) {
          return 'REGISTER';
        }
      }
    } catch {}
    return 'LOGIN';
  });
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [captchaReset, setCaptchaReset] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  // Carousel Slide State
  const [currentSlide, setCurrentSlide] = useState<number>(0);

  // Form Fields
  const [onboardingTrack, setOnboardingTrack] = useState<'ecommerce' | 'service' | 'digital' | 'agri' | 'agency_pro'>(() => {
    try {
      if (typeof window !== 'undefined') {
        const intent = new URLSearchParams(window.location.search).get('intent');
        if (intent === 'partner' || intent === 'ambassador') return 'agency_pro';
      }
      const raw = localStorage.getItem('nana_pending_onboarding_choice');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.track === 'livestream') return 'agri';
        if (parsed?.track) return parsed.track;
      }
    } catch {}
    return 'ecommerce';
  });
  const [expressStoreName, setExpressStoreName] = useState<string>('');
  const [isConciergeOpen, setIsConciergeOpen] = useState<boolean>(false);
  const [fullName, setFullName] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>('BF');
  const [whatsappNumber, setWhatsappNumber] = useState<string>('');
  const [emailInput, setEmailInput] = useState<string>('');
  const [passwordInput, setPasswordInput] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  // Master PIN State (4 à 6 chiffres)
  const [newPin, setNewPin] = useState<string>('');
  const [confirmPin, setConfirmPin] = useState<string>('');
  const [pinStep, setPinStep] = useState<'ENTER' | 'CONFIRM'>('ENTER');

  // Pending Supabase User during PIN setup
  const [pendingAuthUser, setPendingAuthUser] = useState<any>(null);

  // Email verification cooldown
  const [isResending, setIsResending] = useState<boolean>(false);
  const [isCheckingEmail, setIsCheckingEmail] = useState<boolean>(false);

  // Mot de passe oublié
  const [showForgotPasswordModal, setShowForgotPasswordModal] = useState<boolean>(false);
  const [resetEmailInput, setResetEmailInput] = useState<string>('');
  const [isSendingReset, setIsSendingReset] = useState<boolean>(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState<string | null>(null);
  const [resetErrorMsg, setResetErrorMsg] = useState<string | null>(null);

  // Nouveau mot de passe (suite à lien reçu par e-mail)
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [confirmNewPasswordInput, setConfirmNewPasswordInput] = useState<string>('');
  const [showNewPassword, setShowNewPassword] = useState<boolean>(false);
  const [isSavingNewPassword, setIsSavingNewPassword] = useState<boolean>(false);
  const [newPasswordSuccessMsg, setNewPasswordSuccessMsg] = useState<string | null>(null);
  const [newPasswordErrorMsg, setNewPasswordErrorMsg] = useState<string | null>(null);

  // Legal Modal & Consentement explicite (Point 29)
  const [legalConfig, setLegalConfig] = useState<PlatformLegalConfig>(DEFAULT_PLATFORM_LEGAL);
  const [activeLegalDoc, setActiveLegalDoc] = useState<'LEGAL_MENTIONS' | 'PRIVACY_POLICY' | 'ESCROW_CLAUSES' | 'AMBASSADOR_RULES' | null>(null);
  const [acceptedLegalTerms, setAcceptedLegalTerms] = useState<boolean>(false);

  // Logo secret tap
  const [logoTapCount, setLogoTapCount] = useState<number>(0);
  const logoTapTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastLogoTapTimeRef = useRef<number>(0);

  // Auto-slide carousel toutes les 6 secondes
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsub = subscribeToPlatformLegal((cfg) => {
      setLegalConfig(cfg);
    });
    return () => unsub();
  }, []);

  // Détection URL /register, /reset-password, ?step=pin_setup ou hash Supabase recovery
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const pathname = window.location.pathname;
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash;

      // Restaurer les informations d'inscription en attente si présentes
      try {
        const rawPending = localStorage.getItem('nana_pending_verification');
        if (rawPending) {
          const parsed = JSON.parse(rawPending);
          if (parsed?.email) setEmailInput((prev) => prev || String(parsed.email));
          if (parsed?.fullName) setFullName((prev) => prev || String(parsed.fullName));
          if (parsed?.whatsapp) setWhatsappNumber((prev) => prev || String(parsed.whatsapp));
          if (parsed?.selectedCountry) setSelectedCountry(String(parsed.selectedCountry));
        }
      } catch {}

      const urlEmail = params.get('email');
      if (urlEmail) {
        setEmailInput(urlEmail.trim());
      }

      const isRecovery =
        pathname.includes('reset-password') ||
        params.get('type') === 'recovery' ||
        params.get('mode') === 'resetPassword' ||
        hash.includes('type=recovery');

      const wantsPinSetup =
        params.get('step') === 'pin_setup' ||
        params.get('auth') === 'pin_setup';

      if (isRecovery) {
        setStep('RESET_PASSWORD');

        // Échanger le code PKCE si présent
        const code = params.get('code');
        if (code) {
          supabase.auth.exchangeCodeForSession(code).catch(() => {});
        }

        // Échanger les hash tokens si présents
        if (hash.includes('access_token')) {
          const hashParams = new URLSearchParams(hash.substring(1));
          const accessToken = hashParams.get('access_token');
          const refreshToken = hashParams.get('refresh_token');
          if (accessToken && refreshToken) {
            supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).catch(() => {});
          }
        }
      } else if (wantsPinSetup) {
        setInfoMessage('✓ Votre adresse e-mail est confirmée ! Définissez maintenant votre Master PIN à 4 chiffres pour accéder à votre tableau de bord.');
      } else if (pathname === '/register' || params.get('step') === 'register' || params.get('auth') === 'register') {
        setStep('REGISTER');
      }

      // Écouter l'événement Supabase de récupération de mot de passe
      const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
        if (event === 'PASSWORD_RECOVERY') {
          setStep('RESET_PASSWORD');
        }
      });

      return () => {
        subscription?.unsubscribe?.();
      };
    }
  }, []);

  // Détection secrète 5 tapotements
  const handleLogoTap = () => {
    const now = Date.now();
    const isWithinWindow = now - lastLogoTapTimeRef.current <= 1500;
    lastLogoTapTimeRef.current = now;

    if (logoTapTimerRef.current) {
      clearTimeout(logoTapTimerRef.current);
    }

    setLogoTapCount((prev) => {
      const next = isWithinWindow ? prev + 1 : 1;
      if (next >= 5) {
        if (onOpenSaasAdmin) {
          playValidationBeep();
          onOpenSaasAdmin();
        } else if (onOpenSecretAdminModal) {
          playTapBeep();
          onOpenSecretAdminModal();
        }
        return 0;
      }
      logoTapTimerRef.current = setTimeout(() => {
        setLogoTapCount(0);
      }, 1500);
      return next;
    });
  };

  // Au chargement, vérifier session active Supabase Auth
  useEffect(() => {
    const checkCurrentAuth = async () => {
      const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const wantsPinSetup = params?.get('step') === 'pin_setup' || params?.get('auth') === 'pin_setup';

      const fbUser = await getSupabaseCurrentUser();
      if (fbUser) {
        setEmailInput((prev) => fbUser.email || prev);
        if (fbUser.displayName) setFullName((prev) => prev || fbUser.displayName);

        if (!fbUser.emailVerified && fbUser.providerData.some(p => p.providerId === 'password' || p.providerId === 'email')) {
          setStep('EMAIL_VERIFICATION');
          return;
        }

        const profile = await getUserProfile(fbUser.uid);
        if ((profile?.pinCode || profile?.masterPin || profile?.hasMasterPin) && !wantsPinSetup) {
          try {
            sessionStorage.removeItem('nana_SuppressAutoDashboardAuth');
            localStorage.removeItem('nana_pin_setup_pending_uid');
          } catch {}
          // Synchronisation neutre Supabase en arrière-plan
          syncAuthProfileWithSupabase({
            userId: fbUser.uid,
            email: fbUser.email || '',
            fullName: profile.name || fbUser.displayName || '',
            whatsapp: profile.phone || ''
          }).catch(console.warn);

          const completedUser: StoreUser = {
            id: fbUser.uid,
            storeId: profile.storeId || `store-${fbUser.uid.slice(0, 8)}`,
            storeUniqueId: profile.storeUniqueId,
            name: profile.name || fbUser.displayName || 'Utilisateur Nanasore',
            email: fbUser.email || 'utilisateur@nanasore.com',
            avatarUrl: (fbUser as any).photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
            storeName: profile.storeName || 'Mon Espace Nanasore',
            role: profile.role || 'GERANT',
            vendorType: 'ecommerce',
            sellerMode: 'merchant_ecommerce',
            phone: profile.phone || '+226 00 00 00 00',
            city: profile.city || 'Ouagadougou',
            country: 'Burkina Faso',
            currency: 'F CFA',
            defaultCreditLimit: 20000,
            loginProvider: 'google',
            kycStatus: 'unverified',
            pinCode: profile.pinCode,
            masterPin: profile.masterPin,
            pinConfiguredAt: profile.pinConfiguredAt,
            credits: profile.credits !== undefined ? profile.credits : 15,
            createdAt: profile.createdAt || new Date().toISOString(),
          };
          try {
            localStorage.setItem('nana_store_auth_user', JSON.stringify(completedUser));
          } catch {}
          onLoginSuccess(completedUser);
        } else {
          setPendingAuthUser(fbUser);
          setInfoMessage('✓ Votre adresse e-mail est confirmée ! Définissez maintenant votre Master PIN à 4 chiffres avant d’accéder à votre tableau de bord.');
          setStep('PIN_SETUP');
        }
      } else if (wantsPinSetup) {
        setStep('LOGIN');
        setInfoMessage('✓ Votre adresse e-mail est confirmée ! Connectez-vous ci-dessous pour créer votre Master PIN et accéder au tableau de bord.');
      }
    };
    checkCurrentAuth();
  }, []);

  // Rafraîchissement automatique dès que l'utilisateur clique sur le lien de confirmation (même navigateur ou autre appareil)
  const autoVerifiedTransitionRef = useRef<boolean>(false);
  useEffect(() => {
    if (step !== 'EMAIL_VERIFICATION') {
      autoVerifiedTransitionRef.current = false;
      return;
    }

    let cancelled = false;

    const triggerAutoVerificationCheck = async () => {
      if (cancelled || autoVerifiedTransitionRef.current) return;
      const targetEmail = emailInput.trim();
      if (!targetEmail) return;

      const check = await verifyEmailConfirmationStatus(
        targetEmail,
        passwordInput || undefined,
        pendingAuthUser?.uid || pendingAuthUser?.id
      );

      if (cancelled || autoVerifiedTransitionRef.current) return;

      if (check.verified && check.user) {
        autoVerifiedTransitionRef.current = true;
        playValidationBeep();
        setPendingAuthUser(check.user);
        setErrorMessage(null);
        const dial = COUNTRY_DIAL_OPTIONS.find(c => c.code === selectedCountry)?.dialCode || '+226';
        const fullWhatsapp = whatsappNumber.startsWith('+') ? whatsappNumber : `${dial} ${whatsappNumber.trim()}`;
        syncAuthProfileWithSupabase({
          userId: check.user.uid,
          email: check.user.email || targetEmail,
          fullName: fullName.trim() || check.user.displayName || 'Utilisateur Nanasore',
          whatsapp: fullWhatsapp,
        }).catch(() => {});

        // Si la session JWT est active sur cet onglet, passer directement à la création du Master PIN
        const liveUser = await getSupabaseCurrentUser().catch(() => null);
        if (liveUser?.uid || passwordInput) {
          setInfoMessage('✓ Adresse e-mail confirmée avec succès ! Créez maintenant votre Master PIN à 4 chiffres avant d’accéder au tableau de bord.');
          setStep('PIN_SETUP');
        } else {
          setInfoMessage('✓ Adresse e-mail confirmée ! Saisissez votre mot de passe pour créer votre Master PIN.');
          setStep('LOGIN');
        }
      }
    };

    // 1. Écoute instantanée inter-onglets (BroadcastChannel + localStorage event)
    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(AUTH_BROADCAST_CHANNEL);
        bc.onmessage = (ev) => {
          if (ev?.data?.type === 'EMAIL_VERIFIED') {
            triggerAutoVerificationCheck();
          }
        };
      }
    } catch {}

    const handleStorageSignal = (ev: StorageEvent) => {
      if (ev.key === 'nana_email_verified_signal' && ev.newValue) {
        triggerAutoVerificationCheck();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        triggerAutoVerificationCheck();
      }
    };

    window.addEventListener('storage', handleStorageSignal);
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    // 2. Sondage léger toutes les 4 secondes (détecte la validation faite sur téléphone pendant que le PC attend)
    const intervalId = setInterval(triggerAutoVerificationCheck, 4000);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      window.removeEventListener('storage', handleStorageSignal);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      try {
        bc?.close();
      } catch {}
    };
  }, [step, emailInput, passwordInput, pendingAuthUser, fullName, whatsappNumber, selectedCountry]);

  // =========================================================================
  // ACTIONS D'AUTHENTIFICATION
  // =========================================================================

  // 1. Connexion Email
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput) {
      setErrorMessage('Veuillez renseigner votre email et mot de passe.');
      playCancelSound();
      return;
    }

    if (!captchaToken) {
      setErrorMessage('Veuillez valider la vérification de sécurité (Turnstile).');
      playCancelSound();
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const user = await loginWithEmail(emailInput.trim(), passwordInput, captchaToken || undefined).finally(() => setCaptchaReset((n) => n + 1));
      playValidationBeep();

      if (!user.emailVerified && user.providerData.some(p => p.providerId === 'password')) {
        setStep('EMAIL_VERIFICATION');
        return;
      }

      // Synchronisation neutre dans Supabase (kyc_status: none, pricing_model: none)
      await syncAuthProfileWithSupabase({
        userId: user.uid,
        email: user.email || emailInput.trim(),
        fullName: user.displayName || fullName || ''
      });

      const profile = await getUserProfile(user.uid);
      if (profile?.pinCode || profile?.masterPin || profile?.hasMasterPin) {
        try {
          sessionStorage.removeItem('nana_SuppressAutoDashboardAuth');
          localStorage.removeItem('nana_pin_setup_pending_uid');
        } catch {}
        const storeUser: StoreUser = {
          id: user.uid,
          storeId: profile.storeId || `store-${user.uid.slice(0, 8)}`,
          storeUniqueId: profile.storeUniqueId,
          name: profile.name || user.displayName || 'Utilisateur Nanasore',
          email: user.email || emailInput.trim(),
          avatarUrl: (user as any).photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
          storeName: profile.storeName || 'Mon Espace Nanasore',
          role: profile.role || 'GERANT',
          vendorType: 'ecommerce',
          sellerMode: 'merchant_ecommerce',
          phone: profile.phone || '+226 00 00 00 00',
          city: profile.city || 'Ouagadougou',
          country: 'Burkina Faso',
          currency: 'F CFA',
          defaultCreditLimit: 20000,
          loginProvider: 'google',
          kycStatus: 'unverified',
          pinCode: profile.pinCode,
          masterPin: profile.masterPin,
          pinConfiguredAt: profile.pinConfiguredAt,
          credits: profile.credits !== undefined ? profile.credits : 15,
          createdAt: profile.createdAt || new Date().toISOString(),
        };
        try {
          localStorage.setItem('nana_store_auth_user', JSON.stringify(storeUser));
        } catch {}
        playCashChime();
        onLoginSuccess(storeUser);
      } else {
        setPendingAuthUser(user);
        setInfoMessage('✓ Compte vérifié ! Définissez maintenant votre Master PIN à 4 chiffres avant d’accéder à votre tableau de bord.');
        setStep('PIN_SETUP');
      }
    } catch (err: any) {
      playCancelSound();
      console.error('[AUTH ERROR]', err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        setErrorMessage('Email ou mot de passe incorrect.');
      } else if (err.code === 'auth/wrong-password') {
        setErrorMessage('Mot de passe erroné. Veuillez réessayer.');
      } else {
        setErrorMessage(err.message || 'Erreur de connexion. Vérifiez vos identifiants.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 2. Inscription Unique (Nom, WhatsApp, Email, Mot de passe)
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setErrorMessage('Veuillez renseigner votre nom complet.');
      playCancelSound();
      return;
    }
    if (!emailInput.trim() || !passwordInput) {
      setErrorMessage('Veuillez renseigner votre email et mot de passe.');
      playCancelSound();
      return;
    }
    if (passwordInput.length < 6) {
      setErrorMessage('Le mot de passe doit contenir au moins 6 caractères.');
      playCancelSound();
      return;
    }

    if (!acceptedLegalTerms) {
      setErrorMessage('Veuillez accepter les CGU/CGV et la Politique de confidentialité pour créer votre compte.');
      playCancelSound();
      return;
    }

    if (!captchaToken) {
      setErrorMessage('Veuillez valider la vérification de sécurité (Turnstile).');
      playCancelSound();
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    const dial = COUNTRY_DIAL_OPTIONS.find(c => c.code === selectedCountry)?.dialCode || '+226';
    const fullWhatsapp = whatsappNumber.startsWith('+') ? whatsappNumber : `${dial} ${whatsappNumber.trim()}`;
    const resolvedDisplayName = fullName.trim();
    const consentAcceptedAt = new Date().toISOString();
    const consentedDocuments =
      onboardingTrack === 'agency_pro'
        ? ['CGU_CGV', 'PRIVACY_POLICY', 'AMBASSADOR_RULES']
        : ['CGU_CGV', 'PRIVACY_POLICY'];

    try {
      const user = await registerWithEmail(emailInput.trim(), passwordInput, resolvedDisplayName, undefined, captchaToken || undefined).finally(() => setCaptchaReset((n) => n + 1));
      playValidationBeep();

      // Point 29 : Enregistrement horodaté du consentement légal explicite côté serveur
      try {
        fetch('/api/legal/consent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: emailInput.trim().toLowerCase(),
            userId: user.uid,
            documents: consentedDocuments,
            version: '2026.1',
            accepted: true,
            acceptedAt: consentAcceptedAt,
            context: onboardingTrack === 'agency_pro' ? 'signup_ambassador' : 'signup_merchant',
          }),
        }).catch(() => {});
      } catch {}

      try {
        localStorage.setItem(
          'nana_pending_verification',
          JSON.stringify({
            uid: user.uid,
            email: emailInput.trim().toLowerCase(),
            fullName: resolvedDisplayName,
            whatsapp: whatsappNumber.trim(),
            selectedCountry,
            onboardingTrack,
            legalConsentAcceptedAt: consentAcceptedAt,
            legalConsentVersion: '2026.1',
            legalConsentedDocuments: consentedDocuments,
            expressStoreName: expressStoreName.trim(),
            ts: Date.now(),
          })
        );
        localStorage.setItem(
          'nana_pending_onboarding_choice',
          JSON.stringify({
            track: onboardingTrack,
            storeName: expressStoreName.trim(),
          })
        );
      } catch {}

      setPendingAuthUser(user);

      if (!user.emailVerified) {
        setInfoMessage('Un e-mail de confirmation vous a été envoyé. Dès que vous cliquez sur le lien reçu dans votre boîte mail, cette page passera automatiquement à la création de votre Master PIN.');
        setStep('EMAIL_VERIFICATION');
      } else {
        await syncAuthProfileWithSupabase({
          userId: user.uid,
          email: user.email || emailInput.trim(),
          fullName: resolvedDisplayName,
          whatsapp: fullWhatsapp
        });
        setInfoMessage('✓ Compte créé et vérifié ! Définissez maintenant votre Master PIN à 4 chiffres.');
        setStep('PIN_SETUP');
      }
    } catch (err: any) {
      playCancelSound();
      console.error('[REGISTER ERROR]', err);
      if (err.code === 'auth/email-already-in-use' || String(err?.message || '').includes('existe déjà')) {
        setInfoMessage(null);
        setErrorMessage('Un compte existe déjà avec cette adresse e-mail. Veuillez vous connecter ci-dessous.');
        setStep('LOGIN');
      } else {
        setErrorMessage(err.message || 'Erreur lors de la création de compte.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 3. Connexion Google SSO
  const handleGoogleSignInClick = async () => {
    playTapBeep();
    setIsLoading(true);
    setErrorMessage(null);

    // Sauvegarder le choix Express (thème + nom boutique) avant redirection/popup Google
    try {
      localStorage.setItem(
        'nana_pending_onboarding_choice',
        JSON.stringify({
          track: onboardingTrack,
          storeName: expressStoreName.trim(),
        })
      );
    } catch {}

    try {
      const fbUser = await signInWithGoogle();
      if (fbUser) {
        if (fbUser.displayName) setFullName(fbUser.displayName);
        if (fbUser.email) setEmailInput(fbUser.email);

        // Persistance neutre dans Supabase
        await syncAuthProfileWithSupabase({
          userId: fbUser.uid,
          email: fbUser.email || '',
          fullName: fbUser.displayName || expressStoreName.trim() || 'Utilisateur Nanasore'
        });

        const profile = await getUserProfile(fbUser.uid);
        if (profile?.pinCode || profile?.masterPin || profile?.hasMasterPin) {
          try {
            sessionStorage.removeItem('nana_SuppressAutoDashboardAuth');
            localStorage.removeItem('nana_pin_setup_pending_uid');
          } catch {}
          playCashChime();
          const existingUser: StoreUser = {
            id: fbUser.uid,
            storeId: profile.storeId || fbUser.uid,
            storeUniqueId: profile.storeUniqueId,
            name: profile.name || fbUser.displayName || 'Utilisateur Nanasore',
            email: fbUser.email || 'utilisateur@nanasore.com',
            avatarUrl: (fbUser as any).photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
            storeName: profile.storeName || 'Mon Espace Nanasore',
            role: profile.role || 'GERANT',
            vendorType: 'ecommerce',
            sellerMode: 'merchant_ecommerce',
            phone: profile.phone || '+226 00 00 00 00',
            city: profile.city || 'Ouagadougou',
            country: 'Burkina Faso',
            currency: 'F CFA',
            defaultCreditLimit: 20000,
            loginProvider: 'google',
            kycStatus: 'unverified',
            pinCode: profile.pinCode,
            masterPin: profile.masterPin,
            pinConfiguredAt: profile.pinConfiguredAt,
            credits: profile.credits !== undefined ? profile.credits : 15,
            createdAt: profile.createdAt || new Date().toISOString(),
          };
          try {
            localStorage.setItem('nana_store_auth_user', JSON.stringify(existingUser));
          } catch {}
          onLoginSuccess(existingUser);
          return;
        }

        setPendingAuthUser(fbUser);
        setStep('PIN_SETUP');
        playValidationBeep();
      }
    } catch (err: any) {
      console.error('[GOOGLE AUTH ERROR]', err);
      if (err.code !== 'auth/popup-closed-by-user') {
        setErrorMessage(err.message || 'Erreur lors de la connexion Google');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // 4. Clavier Tactile Master PIN (Zero mention de "Caisse Nanasore")
  const handlePinDigitPress = async (digit: string) => {
    playTapBeep();
    if (pinStep === 'ENTER') {
      if (newPin.length < 4) {
        const next = newPin + digit;
        setNewPin(next);
        if (next.length === 4) {
          playValidationBeep();
          setPinStep('CONFIRM');
        }
      }
    } else {
      if (confirmPin.length < newPin.length) {
        const next = confirmPin + digit;
        setConfirmPin(next);
        if (next.length === newPin.length) {
          if (next === newPin) {
            playValidationBeep();
            await finalizeMasterPinSetup(newPin);
          } else {
            playCancelSound();
            setErrorMessage('Les deux codes PIN ne correspondent pas. Recommencez.');
            setConfirmPin('');
            setNewPin('');
            setPinStep('ENTER');
            setTimeout(() => setErrorMessage(null), 3000);
          }
        }
      }
    }
  };

  const handlePinDelete = () => {
    playTapBeep();
    if (pinStep === 'ENTER') {
      setNewPin(prev => prev.slice(0, -1));
    } else {
      setConfirmPin(prev => prev.slice(0, -1));
    }
  };

  // Finalisation Master PIN & Entrée directe dans le Tableau de Bord Unifié (exige un utilisateur réellement authentifié et vérifié)
  const finalizeMasterPinSetup = async (pinValue: string) => {
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const verifiedLiveUser = await getSupabaseCurrentUser().catch(() => null);
      const currentUserAuth = verifiedLiveUser || pendingAuthUser;

      if (!currentUserAuth?.uid || !currentUserAuth?.emailVerified) {
        const check = await verifyEmailConfirmationStatus(
          emailInput.trim(),
          passwordInput,
          pendingAuthUser?.uid || pendingAuthUser?.id
        );
        if (!check.verified || !check.user) {
          playCancelSound();
          setIsLoading(false);
          setNewPin('');
          setConfirmPin('');
          setPinStep('ENTER');
          setErrorMessage(check.message || "Veuillez d'abord confirmer votre adresse e-mail via le lien reçu avant de finaliser votre compte.");
          setStep('EMAIL_VERIFICATION');
          return;
        }
        setPendingAuthUser(check.user);
      }

      const activeAuthUser = verifiedLiveUser?.emailVerified ? verifiedLiveUser : (pendingAuthUser?.emailVerified ? pendingAuthUser : await getSupabaseCurrentUser());
      if (!activeAuthUser?.uid || !activeAuthUser?.emailVerified) {
        playCancelSound();
        setIsLoading(false);
        setErrorMessage("Votre session n'est pas encore active. Veuillez vous connecter avec votre mot de passe pour sceller votre Master PIN.");
        setStep('LOGIN');
        return;
      }

      const uid = activeAuthUser.uid;
      const userEmail = activeAuthUser.email || emailInput.trim();
      const cleanFullName = fullName.trim() || activeAuthUser.displayName || 'Utilisateur Nanasore';
      const dial = COUNTRY_DIAL_OPTIONS.find(c => c.code === selectedCountry)?.dialCode || '+226';
      const fullWhatsapp = whatsappNumber.startsWith('+') ? whatsappNumber : `${dial} ${whatsappNumber.trim()}`;

      let masterPinHashed = pinValue;
      try {
        masterPinHashed = await hashMasterPin(pinValue);
      } catch (hErr) {
        console.warn('[SECURITY] Erreur hachage PIN, repli sécurisé :', hErr);
      }

      // Sceller également le Master PIN dans le coffre serveur (`server_security_vault` / NanaWallet)
      try {
        const { data: sessData } = await supabase.auth.getSession();
        const accessToken = sessData?.session?.access_token || localStorage.getItem('nana_auth_token') || '';
        if (accessToken) {
          await fetch('/api/merchant/wallet/pin/set', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({ userId: uid, pin: pinValue }),
          }).catch(() => {});
        }
      } catch {}

      const storeUniqueId = generateStoreUniqueId();
      const resolvedStoreId = `store-${uid.slice(0, 8)}`;

      // Résolution du parcours choisi à l'inscription (Express vs Agence/Pro)
      let resolvedTrack: 'ecommerce' | 'service' | 'digital' | 'agri' | 'agency_pro' = onboardingTrack;
      let resolvedExpressShopName = expressStoreName.trim();
      try {
        const rawChoice = localStorage.getItem('nana_pending_onboarding_choice');
        if (rawChoice) {
          const parsedChoice = JSON.parse(rawChoice);
          if (parsedChoice?.track === 'livestream') {
            resolvedTrack = 'agri';
          } else if (parsedChoice?.track) {
            resolvedTrack = parsedChoice.track;
          }
          if (parsedChoice?.storeName && !resolvedExpressShopName) {
            resolvedExpressShopName = String(parsedChoice.storeName).trim();
          }
        }
      } catch {}

      const isExpressTrack =
        resolvedTrack === 'ecommerce' ||
        resolvedTrack === 'service' ||
        resolvedTrack === 'digital' ||
        resolvedTrack === 'agri';
      const expressThemeMap: Record<'ecommerce' | 'service' | 'digital' | 'agri', { themeId: string; prefix: string; sellerMode: 'merchant_ecommerce' | 'creator_trainer' }> = {
        ecommerce: { themeId: 'theme-minimal-royal', prefix: 'mr', sellerMode: 'merchant_ecommerce' },
        service: { themeId: 'theme-service-portfolio', prefix: 'sp', sellerMode: 'merchant_ecommerce' },
        digital: { themeId: 'theme-digital-pro', prefix: 'dp', sellerMode: 'creator_trainer' },
        agri: { themeId: 'theme-agri-elevage', prefix: 'ae', sellerMode: 'merchant_ecommerce' },
      };
      const expressSpec = isExpressTrack ? expressThemeMap[resolvedTrack] : null;
      const finalStoreDisplayName =
        (isExpressTrack && resolvedExpressShopName) ||
        (isExpressTrack && cleanFullName ? `Boutique ${cleanFullName}` : 'Mon Espace Nanasore');
      const finalSellerMode = expressSpec ? expressSpec.sellerMode : ('merchant_ecommerce' as const);
      const slugBase = finalStoreDisplayName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 36);
      let finalStoreSlug = slugBase || `boutique-${uid.slice(0, 4)}`;
      if (slugBase) {
        try {
          const { data: taken } = await supabase
            .from('app_registry')
            .select('id')
            .eq('store_slug', slugBase)
            .limit(1);
          if (taken && taken.length > 0) {
            finalStoreSlug = `${slugBase}-${uid.slice(0, 4)}`;
          }
        } catch {}
      }

      const userProfileData: any = {
        id: uid,
        storeId: resolvedStoreId,
        storeUniqueId,
        name: cleanFullName,
        email: userEmail,
        storeName: finalStoreDisplayName,
        role: 'GERANT' as UserRole,
        vendorType: resolvedTrack === 'digital' ? ('digital' as const) : ('ecommerce' as const),
        sellerMode: finalSellerMode,
        plan: 'free',
        subscriptionPlan: 'free',
        subscriptionStatus: 'ACTIVE' as const,
        phone: fullWhatsapp,
        city: 'Ouagadougou',
        country: COUNTRY_DIAL_OPTIONS.find(c => c.code === selectedCountry)?.name || 'Burkina Faso',
        currency: 'F CFA',
        defaultCreditLimit: 20000,
        loginProvider: 'email' as const,
        kycStatus: 'none' as const,
        pinCode: pinValue,
        masterPin: masterPinHashed,
        pinConfiguredAt: Date.now(),
        setupCompleted: true,
        credits: 15,
        createdAt: new Date().toISOString(),
      };

      const finalStoreUser: StoreUser = {
        ...userProfileData,
        avatarUrl: (activeAuthUser as any)?.photoURL || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80',
      };

      // 1. Sauvegarde locale uniquement après vérification effective de l'e-mail ET création du Master PIN
      try {
        sessionStorage.removeItem('nana_SuppressAutoDashboardAuth');
        localStorage.removeItem('nana_pin_setup_pending_uid');
        localStorage.removeItem('nana_pending_verification');
        localStorage.removeItem('nana_pending_onboarding_choice');
        localStorage.removeItem('nana_merchant_universes');
        localStorage.removeItem('nana_current_app_id');
        localStorage.setItem(`nana_master_pin_configured_${uid}`, '1');
        localStorage.setItem('nana_store_auth_user', JSON.stringify(finalStoreUser));
        localStorage.setItem(`nana_user_profile_${uid}`, JSON.stringify(finalStoreUser));
        localStorage.setItem('nana_user_master_pin', masterPinHashed);
        localStorage.setItem('nanasore_seller_mode', finalSellerMode);

        if (isExpressTrack && expressSpec) {
          localStorage.setItem('nana_express_onboarding_track', resolvedTrack);
          localStorage.setItem(
            'nana_express_onboarding_launch',
            JSON.stringify({
              storeId: resolvedStoreId,
              storeSlug: finalStoreSlug,
              activeThemeId: expressSpec.themeId,
              themePrefix: expressSpec.prefix,
              track: resolvedTrack,
              storeName: finalStoreDisplayName,
            })
          );
          localStorage.setItem(`nana_tenant_${resolvedStoreId}_active_theme`, expressSpec.themeId);
        } else {
          localStorage.removeItem('nana_express_onboarding_track');
          localStorage.removeItem('nana_express_onboarding_launch');
        }

        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', isExpressTrack ? '/dashboard/vitrine/nsore' : '/dashboard');
        }
      } catch {}

      // 2. Auto-activation du thème dans Supabase pour les parcours Express (visible immédiatement sur la vitrine & NaNa Market)
      if (isExpressTrack && expressSpec) {
        const publicShopUrl = `https://nsore.shop/${expressSpec.prefix}/${finalStoreSlug}`;
        supabase
          .from('app_registry')
          .upsert(
            {
              key: `theme_config_${resolvedStoreId}`,
              name: 'theme_config',
              tenant_id: resolvedStoreId,
              module_key: 'theme_config',
              theme_key: expressSpec.themeId,
              config_json: {
                activeThemeId: expressSpec.themeId,
                active_theme_id: expressSpec.themeId,
                themePrefix: expressSpec.prefix,
                publicShopUrl,
                storeSlug: finalStoreSlug,
                customConfig: {
                  storeName: finalStoreDisplayName,
                  whatsappNumber: fullWhatsapp,
                  city: userProfileData.city,
                  country: userProfileData.country,
                },
                updated_at: new Date().toISOString(),
              },
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'key' }
          )
          .then(null, (e) => console.warn('[EXPRESS_ONBOARDING] Sync theme_config notice:', e));
      }

      // 3. Sauvegarde Cloud en arrière-plan sans bloquer l'UI
      saveUserProfile(uid, userProfileData).catch(e => console.warn('[STORAGE] Profil async notice:', e));
      syncAuthProfileWithSupabase({
        userId: uid,
        email: userEmail,
        fullName: cleanFullName,
        whatsapp: fullWhatsapp
      }).catch(e => console.warn('[SYNC] Cloud async notice:', e));

      playCashChime();
      setIsLoading(false);
      onLoginSuccess(finalStoreUser);
    } catch (err: any) {
      console.error('[MASTER_PIN_FINALIZE_ERROR]', err);
      playCancelSound();
      setIsLoading(false);
      setErrorMessage(err?.message || "Impossible de finaliser la configuration. Veuillez vous connecter.");
      setStep('LOGIN');
    }
  };

  // Réinitialisation mot de passe
  const handleSendResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmailInput.trim()) {
      setResetErrorMsg('Veuillez saisir votre adresse email.');
      return;
    }
    setIsSendingReset(true);
    setResetErrorMsg(null);
    setResetSuccessMsg(null);
    try {
      await resetPasswordEmail(resetEmailInput.trim());
      playValidationBeep();
      setResetSuccessMsg('Un lien de réinitialisation sécurisé a été envoyé à votre adresse email.');
    } catch (err: any) {
      playCancelSound();
      console.error("Erreur complète reset :", err);
      setResetErrorMsg(err?.message || String(err) || "Erreur lors de la demande de réinitialisation.");
    } finally {
      setIsSendingReset(false);
    }
  };

  // Enregistrement du nouveau mot de passe
  const handleSaveNewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewPasswordErrorMsg(null);
    setNewPasswordSuccessMsg(null);

    if (newPasswordInput.length < 6) {
      setNewPasswordErrorMsg('Le mot de passe doit comporter au moins 6 caractères.');
      return;
    }

    if (newPasswordInput !== confirmNewPasswordInput) {
      setNewPasswordErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setIsSavingNewPassword(true);
    try {
      await updateUserPassword(newPasswordInput);
      playValidationBeep();
      setNewPasswordSuccessMsg('✓ Votre mot de passe a été modifié avec succès ! Redirection en cours...');
      setTimeout(() => {
        setStep('LOGIN');
        setInfoMessage('Votre nouveau mot de passe est opérationnel. Vous pouvez vous connecter.');
        setNewPasswordInput('');
        setConfirmNewPasswordInput('');
      }, 1800);
    } catch (err: any) {
      playCancelSound();
      console.error('Erreur changement mot de passe :', err);
      setNewPasswordErrorMsg(err?.message || 'Impossible de mettre à jour le mot de passe. Veuillez redemander un lien.');
    } finally {
      setIsSavingNewPassword(false);
    }
  };

  const activeSlideData = CAROUSEL_SLIDES[currentSlide];

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-3 sm:p-6 lg:p-8 bg-slate-950 font-sans selection:bg-blue-600 selection:text-white relative overflow-x-hidden">
      
      {/* Halos d'ambiance en arrière-plan */}
      <div className="absolute -top-32 -left-32 w-80 h-80 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-32 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 left-1/4 w-80 h-80 bg-emerald-600/15 rounded-full blur-3xl pointer-events-none" />

      {/* ===================================================================== */}
      {/* COCKPIT D'AUTHENTIFICATION UNIFIÉ NANASORE (STYLE NANASWITCH CLOUD)   */}
      {/* ===================================================================== */}
      <div className="w-full max-w-5xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[640px] relative z-10">
        
        {/* =================================================================== */}
        {/* COLONNE GAUCHE (5/12) : CARROUSEL D'IMAGES & SALUTATION (DESKTOP)   */}
        {/* =================================================================== */}
        <div className="hidden lg:flex lg:col-span-5 bg-gradient-to-br from-blue-700 via-indigo-900 to-slate-950 p-6 sm:p-8 lg:p-10 text-white flex-col justify-between relative overflow-hidden">
          
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-blue-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-72 h-72 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />

          {/* En-tête de Marque & Salutation de Bienvenue en haut */}
          <div className="space-y-6 relative z-10">
            <div className="flex items-center justify-between gap-2">
              <div 
                onClick={handleLogoTap} 
                className="cursor-pointer active:scale-95 transition-transform" 
                title="Nanasore"
              >
                <NanasoreLogo variant="horizontal" size="md" theme="dark" />
              </div>

              {onBack && (
                <button
                  type="button"
                  onClick={() => { playTapBeep(); onBack(); }}
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition cursor-pointer flex items-center gap-1 text-xs font-bold"
                  title="Retour à l'accueil"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Accueil</span>
                </button>
              )}
            </div>

            {/* Salutation de bienvenue chaleureuse */}
            <div className="space-y-1.5 pt-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-blue-100 text-[11px] font-black uppercase tracking-wider">
                <Globe className="w-3.5 h-3.5 text-amber-300" />
                <span>Portail Universel Nanasore</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white leading-tight">
                Bienvenue sur Nanasore
              </h1>
              <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
                Votre plateforme unifiée pour créer et développer votre business en toute sécurité et souveraineté.
              </p>
            </div>

            {/* Carrousel Interactif d'Explication (3 Slides) */}
            <div className="pt-2">
              <div className="bg-white/10 backdrop-blur-md border border-white/15 p-4 sm:p-5 rounded-2xl space-y-3 min-h-[220px] flex flex-col justify-between transition-all duration-300">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-black uppercase tracking-wider mb-2">
                    {activeSlideData.badgeIcon}
                    <span>{activeSlideData.badge}</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    {activeSlideData.title}
                  </h3>
                  <p className="text-[11.5px] text-blue-100/90 mt-1 leading-relaxed">
                    {activeSlideData.subtitle}
                  </p>
                </div>

                <div className="space-y-2 pt-1 border-t border-white/10">
                  {activeSlideData.steps.map((st, sIdx) => (
                    <div key={sIdx} className="flex items-start gap-2 text-xs">
                      <div className="w-4 h-4 rounded-full bg-white/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5 font-bold text-[10px]">
                        ✓
                      </div>
                      <div>
                        <strong className="text-white font-bold">{st.title} : </strong>
                        <span className="text-blue-100 text-[11px]">{st.desc}</span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-1 text-[10.5px] font-extrabold text-amber-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span>{activeSlideData.highlight}</span>
                </div>
              </div>

              {/* Contrôles du Carrousel (Puces indicatrices & Flèches) */}
              <div className="flex items-center justify-between pt-3">
                <div className="flex items-center gap-2">
                  {CAROUSEL_SLIDES.map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      type="button"
                      onClick={() => { playTapBeep(); setCurrentSlide(dotIdx); }}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        currentSlide === dotIdx ? 'w-6 bg-white' : 'w-2 bg-white/30 hover:bg-white/50'
                      }`}
                      aria-label={`Aller au slide ${dotIdx + 1}`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1 text-white/70">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setCurrentSlide((prev) => (prev - 1 + CAROUSEL_SLIDES.length) % CAROUSEL_SLIDES.length);
                    }}
                    className="p-1 rounded-lg hover:bg-white/10 hover:text-white transition cursor-pointer"
                    title="Slide précédent"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setCurrentSlide((prev) => (prev + 1) % CAROUSEL_SLIDES.length);
                    }}
                    className="p-1 rounded-lg hover:bg-white/10 hover:text-white transition cursor-pointer"
                    title="Slide suivant"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Pied de Carte Gauche : Engagement Souverain & SLA */}
          <div className="pt-6 border-t border-white/15 relative z-10 flex items-center justify-between text-[11px] text-blue-200">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Chiffrement SSL & Isolation Zero-Trust</span>
            </div>
            <span className="font-mono font-bold text-emerald-300">SLA 99.98%</span>
          </div>
        </div>

        {/* =================================================================== */}
        {/* COLONNE DROITE (7/12) : FORMULAIRE EN BLANC PUR & BLEU ROYAL        */}
        {/* =================================================================== */}
        <div className="lg:col-span-7 p-4 sm:p-8 lg:p-10 flex flex-col justify-between bg-white overflow-y-auto">
          
          <div>
            {/* En-tête mobile compact (Logo + Retour) — le formulaire apparaît immédiatement */}
            <div className="flex lg:hidden items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
              <div onClick={handleLogoTap} className="cursor-pointer">
                <NanasoreLogo variant="horizontal" size="sm" theme="light" />
              </div>
              {onBack && (
                <button
                  type="button"
                  onClick={() => { playTapBeep(); onBack(); }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer flex items-center gap-1 text-xs font-bold"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Retour</span>
                </button>
              )}
            </div>
            {/* Messages d'erreur ou de succès */}
            {errorMessage && (
              <div className="mb-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}
            {infoMessage && (
              <div className="mb-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
                <Check className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{infoMessage}</span>
              </div>
            )}

            {/* Onglets Connexion / Inscription si on n'est pas dans le PIN setup ou reset password */}
            {step !== 'PIN_SETUP' && step !== 'EMAIL_VERIFICATION' && step !== 'RESET_PASSWORD' && (
              <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-2xl mb-6">
                <button
                  type="button"
                  onClick={() => { playTapBeep(); setStep('LOGIN'); setErrorMessage(null); }}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    step === 'LOGIN' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  onClick={() => { playTapBeep(); setStep('REGISTER'); setErrorMessage(null); }}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    step === 'REGISTER' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Inscription Gratuite
                </button>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* CAS 1 : CONNEXION                                             */}
            {/* ------------------------------------------------------------- */}
            {step === 'LOGIN' && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    Bon retour parmi nous !
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Connectez-vous pour accéder immédiatement à votre Quartier Général unifié.
                  </p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Mail className="w-3.5 h-3.5 text-blue-600" />
                      Adresse Email :
                    </label>
                    <input
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="nom@exemple.com"
                      className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-blue-600" />
                        Mot de passe :
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          playTapBeep();
                          setResetEmailInput(emailInput);
                          setShowForgotPasswordModal(true);
                        }}
                        className="text-[11px] font-bold text-blue-600 hover:underline cursor-pointer"
                      >
                        Mot de passe oublié ?
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={passwordInput}
                        onChange={(e) => setPasswordInput(e.target.value)}
                        placeholder="••••••••"
                        className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <TurnstileWidget action="login" onToken={setCaptchaToken} resetSignal={captchaReset} />
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
                  >
                    {isLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <KeyRound className="w-4 h-4" />
                        <span>Se Connecter à mon Espace</span>
                      </>
                    )}
                  </button>
                </form>

                <div className="relative flex items-center justify-center my-4">
                  <div className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-[11px] text-slate-400 uppercase tracking-wider font-bold">
                    ou
                  </span>
                </div>

                {/* Bouton Google SSO */}
                <button
                  type="button"
                  onClick={handleGoogleSignInClick}
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-2.5 transition active:scale-[0.98] cursor-pointer shadow-sm"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                  </svg>
                  <span>Continuer avec Google</span>
                </button>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* CAS 2 : INSCRIPTION UNIQUE (Nom, WhatsApp, Email, Pass)       */}
            {/* ------------------------------------------------------------- */}
            {step === 'REGISTER' && (
              <div className="space-y-4 animate-in fade-in duration-200">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-blue-200 text-[#1D4ED8] text-[10px] font-black uppercase tracking-wide mb-2">
                    <LayoutTemplate className="w-3 h-3 text-[#2563EB]" />
                    <span>Vrais thèmes pro façon Shopify • Prête en 30s</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    {onboardingTrack === 'agency_pro'
                      ? 'Créer votre Compte Pro (Agences, Campus, etc.)'
                      : 'Ouvrez votre vraie boutique pro en 30s'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                    Pas une simple liste basique : vrai thème design, Commande WhatsApp, Appel Vidéo anti-arnaque &amp; Live Shopping inclus. Gratuit sans carte bancaire.
                  </p>
                </div>

                <form onSubmit={handleRegister} className="space-y-3.5">
                  {/* Choix du parcours : Express (30s) vs Autres (agences, campus, etc.) */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                      <span>1. Choisissez votre univers (vrai thème activé auto) :</span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-black text-[#1D4ED8] bg-[#EFF6FF] border border-blue-200 px-2 py-0.5 rounded-full">
                        {onboardingTrack === 'agency_pro' ? (
                          'Mode Pro'
                        ) : (
                          <>
                            <Zap className="w-3 h-3 text-[#2563EB]" />
                            <span>Express 30s</span>
                          </>
                        )}
                      </span>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        {
                          id: 'ecommerce',
                          icon: ShoppingBag,
                          title: 'Commerçant / E-shop',
                          sub: 'Vrai thème Shopify physique',
                          badge: 'Express',
                        },
                        {
                          id: 'service',
                          icon: Wrench,
                          title: 'Prestation de service',
                          sub: 'Portfolio, slides & WhatsApp',
                          badge: 'Express',
                        },
                        {
                          id: 'digital',
                          icon: Laptop,
                          title: 'Produits digitaux',
                          sub: 'Ebooks, packs & formations',
                          badge: 'Express',
                        },
                        {
                          id: 'agri',
                          icon: Sprout,
                          title: 'Agri & Élevage',
                          sub: 'Récoltes, lots d’élevage & Escrow',
                          badge: 'Express',
                        },
                        {
                          id: 'agency_pro',
                          icon: Building2,
                          title: 'Autres (agences, campus, etc.)',
                          sub: 'Multi-clients, Ambassadeur & Académie',
                          badge: 'Complet',
                        },
                      ].map((opt) => {
                        const active = onboardingTrack === opt.id;
                        const IconComp = opt.icon;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              playTapBeep();
                              setOnboardingTrack(opt.id as any);
                            }}
                            className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                              opt.id === 'agency_pro' ? 'col-span-2' : ''
                            } ${
                              active
                                ? 'border-[#1D4ED8] bg-[#EFF6FF] ring-2 ring-blue-200 shadow-sm'
                                : 'border-blue-100 bg-white hover:border-blue-300 hover:bg-[#F8FBFF]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`w-7 h-7 rounded-lg flex items-center justify-center border transition-colors ${
                                  active
                                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8] shadow-xs'
                                    : 'bg-[#EFF6FF] text-[#2563EB] border-blue-200'
                                }`}
                              >
                                <IconComp className="w-3.5 h-3.5" />
                              </span>
                              <span
                                className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                                  active
                                    ? 'bg-[#1D4ED8] text-white'
                                    : 'bg-[#DBEAFE] text-[#1D4ED8]'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            </div>
                            <div className={`text-[11px] font-black mt-1.5 leading-tight ${active ? 'text-[#1E3A8A]' : 'text-[#17347A]'}`}>
                              {opt.title}
                            </div>
                            <div className="text-[10px] text-[#3B62B8] leading-tight mt-0.5">
                              {opt.sub}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Nom de la boutique / activité + aperçu instantané du lien (parcours Express) */}
                  {onboardingTrack !== 'agency_pro' && (
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Store className="w-3.5 h-3.5 text-[#1D4ED8]" />
                        {onboardingTrack === 'service'
                          ? '2. Nom de votre studio / activité :'
                          : onboardingTrack === 'digital'
                          ? '2. Nom de votre boutique digitale :'
                          : onboardingTrack === 'agri'
                          ? '2. Nom de votre ferme / coopérative :'
                          : '2. Nom de votre boutique :'}
                      </label>
                      <input
                        type="text"
                        required
                        value={expressStoreName}
                        onChange={(e) => setExpressStoreName(e.target.value)}
                        placeholder={
                          onboardingTrack === 'service'
                            ? 'Ex: Studio Créa Ouaga, Plomberie Express...'
                            : onboardingTrack === 'digital'
                            ? 'Ex: Académie Business Digital...'
                            : onboardingTrack === 'agri'
                            ? 'Ex: Ferme Soleil Levant, Coopérative Faso Bio...'
                            : 'Ex: Boutique Amina Mode, Tech Dakar...'
                        }
                        className="w-full bg-slate-50 border border-slate-300 focus:border-[#1D4ED8] focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-slate-900 placeholder-slate-400 outline-none transition"
                      />
                      {expressStoreName.trim().length >= 2 && (() => {
                        const slugPreview = expressStoreName
                          .trim()
                          .toLowerCase()
                          .normalize('NFD')
                          .replace(/[\u0300-\u036f]/g, '')
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-+|-+$/g, '') || 'ma-boutique';
                        const themeMeta =
                          onboardingTrack === 'service'
                            ? { prefix: 'sp', label: 'Thème Service Pro' }
                            : onboardingTrack === 'digital'
                            ? { prefix: 'dp', label: 'Thème Digital Pro' }
                            : onboardingTrack === 'agri'
                            ? { prefix: 'ae', label: 'Thème Agri & Élevage' }
                            : { prefix: 'eo', label: 'Thème Electro Pro' };
                        return (
                          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#EFF6FF] border border-blue-200 text-[11px]">
                            <span className="font-mono font-bold text-[#1E40AF] truncate">
                              ✓ nanasore.com/{themeMeta.prefix}/{slugPreview}
                            </span>
                            <span className="px-2 py-0.5 rounded-full bg-white text-[#1D4ED8] border border-blue-200 text-[9px] font-black shrink-0">
                              {themeMeta.label}
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Nom complet obligatoire pour tous les parcours d'inscription vendeur */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      Nom complet :
                    </label>
                    <input
                      type="text"
                      name="full_name"
                      autoComplete="name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Ex: Ibrahim Konkobo"
                      className="w-full bg-slate-50 border border-slate-300 focus:border-[#1D4ED8] focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition"
                    />
                  </div>

                  {/* Numéro WhatsApp avec préfixe pays */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#1D4ED8]" />
                      {onboardingTrack === 'agency_pro'
                        ? 'Numéro WhatsApp (Notifications & Paiements) :'
                        : '3. Votre numéro WhatsApp (pour recevoir vos commandes) :'}
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={selectedCountry}
                        onChange={(e) => setSelectedCountry(e.target.value)}
                        className="bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2.5 text-xs text-slate-800 font-bold outline-none focus:border-blue-600 shrink-0 max-w-[130px] sm:max-w-[180px] cursor-pointer truncate"
                      >
                        {COUNTRY_DIAL_OPTIONS.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.flag} {c.dialCode} ({c.name})
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        required
                        value={whatsappNumber}
                        onChange={(e) => setWhatsappNumber(e.target.value)}
                        placeholder="Numéro WhatsApp"
                        className="flex-1 bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition"
                      />
                    </div>
                  </div>

                  {/* Email & Mot de passe en grille compacte sur desktop */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-blue-600" />
                        Adresse Email :
                      </label>
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="nom@exemple.com"
                        className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-blue-600" />
                        Mot de passe (6 car. min) :
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={passwordInput}
                          onChange={(e) => setPasswordInput(e.target.value)}
                          placeholder="••••••••"
                          className="w-full bg-slate-50 border border-slate-300 focus:border-blue-600 focus:bg-white focus:ring-2 focus:ring-blue-100 rounded-xl px-3.5 py-2.5 pr-10 text-sm text-slate-900 placeholder-slate-400 outline-none transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Point 29 : Consentement explicite obligatoire & horodaté */}
                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11.5px] text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      required
                      checked={acceptedLegalTerms}
                      onChange={(e) => setAcceptedLegalTerms(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                    />
                    <span className="leading-snug">
                      J’ai lu et j’accepte les{' '}
                      <button
                        type="button"
                        onClick={() => setActiveLegalDoc('LEGAL_MENTIONS')}
                        className="text-blue-700 font-bold underline hover:text-blue-900 cursor-pointer"
                      >
                        CGU/CGV
                      </button>
                      , la{' '}
                      <button
                        type="button"
                        onClick={() => setActiveLegalDoc('PRIVACY_POLICY')}
                        className="text-blue-700 font-bold underline hover:text-blue-900 cursor-pointer"
                      >
                        Politique de confidentialité
                      </button>
                      {onboardingTrack === 'agency_pro' && (
                        <>
                          {' '}et les{' '}
                          <button
                            type="button"
                            onClick={() => setActiveLegalDoc('AMBASSADOR_RULES')}
                            className="text-blue-700 font-bold underline hover:text-blue-900 cursor-pointer"
                          >
                            Règles du programme Ambassadeur
                          </button>
                        </>
                      )}{' '}
                      (v2026.1).
                    </span>
                  </label>

                  <TurnstileWidget action="signup" onToken={setCaptchaToken} resetSignal={captchaReset} />
                  <button
                    type="submit"
                    disabled={isLoading || !acceptedLegalTerms}
                    className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-[#1E40AF] via-[#2563EB] to-[#1D4ED8] hover:brightness-110 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-600/25 active:scale-[0.98] transition cursor-pointer disabled:opacity-50"
                  >
                    {isLoading ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <Zap className="w-4 h-4 text-amber-300" />
                        <span>
                          {onboardingTrack === 'agency_pro'
                            ? 'Créer mon Compte Agence / Pro'
                            : 'Ouvrir ma vraie boutique pro maintenant'}
                        </span>
                      </>
                    )}
                  </button>
                </form>

                <div className="relative flex items-center justify-center my-3">
                  <div className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-[11px] text-slate-400 uppercase tracking-wider font-bold">
                    ou
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleSignInClick}
                  disabled={isLoading}
                  className="w-full py-2.5 px-4 rounded-xl border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs flex items-center justify-center gap-2.5 transition active:scale-[0.98] cursor-pointer shadow-sm"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z" />
                    <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 10.04 0 12s.45 3.82 1.25 5.42l4.03-3.15z" />
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
                  </svg>
                  <span>S'inscrire avec Google</span>
                </button>

                {/* Options rapides : Faire créer par un expert + Programme Ambassadeur 20% */}
                <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setIsConciergeOpen(true);
                    }}
                    className="py-2 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Headphones className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Faire créer par un expert</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      if (typeof window !== 'undefined') {
                        window.history.pushState({}, '', '/ambassadeur');
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }
                    }}
                    className="py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 font-bold text-[11px] flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Devenir Ambassadeur (20%)</span>
                  </button>
                </div>

                <ConciergeStoreRequestModal
                  isOpen={isConciergeOpen}
                  onClose={() => setIsConciergeOpen(false)}
                />
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* CAS 3 : CONFIGURATION DU MASTER PIN (Zero mention de Caisse)  */}
            {/* ------------------------------------------------------------- */}
            {step === 'PIN_SETUP' && (
              <div className="space-y-4 animate-in fade-in duration-200 text-center flex flex-col items-center">
                {/* Badge de Sécurité Souveraine */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-bold shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>{pinStep === 'ENTER' ? 'Étape 1 sur 2 : Création du Master PIN' : 'Étape 2 sur 2 : Confirmation du code'}</span>
                </div>

                <div className="relative">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-lg shadow-blue-500/25 mb-1 mx-auto">
                    <KeyRound className="w-7 h-7" />
                  </div>
                </div>

                <div>
                  <h2 className="text-xl font-black text-slate-900 tracking-tight">
                    {pinStep === 'ENTER' ? 'Définir votre Master PIN Secret' : 'Confirmez votre Master PIN'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    {pinStep === 'ENTER'
                      ? 'Ce code secret à 4 chiffres protège vos fonds, vos retraits et l’accès administrateur de votre boutique.'
                      : 'Tapez une seconde fois votre code à 4 chiffres pour le sceller et débloquer immédiatement votre espace.'}
                  </p>
                </div>

                {/* 4 Boîtes Indicatrices Prestige */}
                <div className="flex items-center justify-center gap-3 my-2">
                  {[0, 1, 2, 3].map((idx) => {
                    const currentDigits = pinStep === 'ENTER' ? newPin : confirmPin;
                    const isFilled = currentDigits.length > idx;
                    const isCurrent = currentDigits.length === idx;
                    return (
                      <div
                        key={idx}
                        className={`w-12 h-14 rounded-2xl flex items-center justify-center transition-all duration-200 border-2 ${
                          isFilled
                            ? 'bg-gradient-to-b from-blue-600 to-indigo-700 border-blue-500 shadow-md shadow-blue-500/30 scale-105'
                            : isCurrent
                            ? 'border-blue-500 bg-white ring-4 ring-blue-100 shadow-sm'
                            : 'border-slate-200 bg-slate-50/80'
                        }`}
                      >
                        {isFilled ? (
                          <div className="w-3.5 h-3.5 rounded-full bg-white shadow-sm animate-in zoom-in duration-150" />
                        ) : (
                          <div className={`w-2 h-2 rounded-full ${isCurrent ? 'bg-blue-400 animate-pulse' : 'bg-slate-300'}`} />
                        )}
                      </div>
                    );
                  })}
                </div>

                {isLoading && (
                  <div className="flex items-center gap-2 text-xs font-bold text-blue-600 animate-pulse py-1">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Initialisation sécurisée de votre espace...</span>
                  </div>
                )}

                {/* Pavé Numérique Tactile Moderne Type Fintech */}
                <div className="grid grid-cols-3 gap-2 max-w-[270px] w-full pt-1">
                  {[
                    { digit: '1', sub: '•' },
                    { digit: '2', sub: 'ABC' },
                    { digit: '3', sub: 'DEF' },
                    { digit: '4', sub: 'GHI' },
                    { digit: '5', sub: 'JKL' },
                    { digit: '6', sub: 'MNO' },
                    { digit: '7', sub: 'PQRS' },
                    { digit: '8', sub: 'TUV' },
                    { digit: '9', sub: 'WXYZ' },
                  ].map(({ digit, sub }) => (
                    <button
                      key={digit}
                      type="button"
                      disabled={isLoading}
                      onClick={() => handlePinDigitPress(digit)}
                      className="h-13 rounded-2xl bg-white hover:bg-blue-50/50 hover:border-blue-400 text-slate-800 transition-all active:scale-95 cursor-pointer shadow-xs border border-slate-200/90 flex flex-col items-center justify-center disabled:opacity-50"
                    >
                      <span className="text-xl font-black leading-none">{digit}</span>
                      <span className="text-[8px] font-bold text-slate-400 tracking-widest mt-0.5">{sub}</span>
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => {
                      playTapBeep();
                      setNewPin('');
                      setConfirmPin('');
                      setPinStep('ENTER');
                    }}
                    className="h-13 rounded-2xl bg-slate-100/80 hover:bg-slate-200 text-slate-600 font-bold text-xs transition active:scale-95 cursor-pointer border border-slate-200 flex flex-col items-center justify-center gap-0.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
                    <span className="text-[9px] tracking-wider uppercase">Effacer</span>
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handlePinDigitPress('0')}
                    className="h-13 rounded-2xl bg-white hover:bg-blue-50/50 hover:border-blue-400 text-slate-800 transition-all active:scale-95 cursor-pointer shadow-xs border border-slate-200/90 flex flex-col items-center justify-center disabled:opacity-50"
                  >
                    <span className="text-xl font-black leading-none">0</span>
                    <span className="text-[8px] font-bold text-slate-400 tracking-widest mt-0.5">+</span>
                  </button>
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={handlePinDelete}
                    className="h-13 rounded-2xl bg-slate-100/80 hover:bg-slate-200 text-slate-700 font-bold text-sm transition active:scale-95 cursor-pointer border border-slate-200 flex items-center justify-center disabled:opacity-50"
                  >
                    <span className="text-base font-bold">⌫</span>
                  </button>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* CAS 4 : VÉRIFICATION EMAIL                                    */}
            {/* ------------------------------------------------------------- */}
            {step === 'EMAIL_VERIFICATION' && (
              <div className="space-y-4 text-center animate-in fade-in duration-200 flex flex-col items-center">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 shadow-md">
                  <Mail className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900">
                    Vérifiez votre boîte de réception
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    Un email de confirmation a été envoyé à <strong>{emailInput}</strong>. Cliquez sur le lien reçu dans votre boîte mail (vérifiez aussi vos spams) : cette page se rafraîchira automatiquement vers la création de votre <strong>Master PIN</strong>.
                  </p>
                  <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-[11px] font-bold text-blue-600">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>En attente de confirmation de votre e-mail...</span>
                  </div>
                </div>
                <div className="pt-2 flex flex-col gap-2 w-full max-w-xs">
                  <button
                    type="button"
                    disabled={isCheckingEmail}
                    onClick={async () => {
                      setIsCheckingEmail(true);
                      setErrorMessage(null);
                      setInfoMessage(null);
                      const check = await verifyEmailConfirmationStatus(
                        emailInput.trim(),
                        passwordInput,
                        pendingAuthUser?.uid || pendingAuthUser?.id
                      );
                      setIsCheckingEmail(false);
                      if (!check.verified || !check.user) {
                        playCancelSound();
                        setErrorMessage(
                          check.message ||
                            "Votre adresse e-mail n'est pas encore confirmée. Veuillez cliquer sur le lien reçu par e-mail avant de continuer."
                        );
                        return;
                      }
                      autoVerifiedTransitionRef.current = true;
                      playValidationBeep();
                      setPendingAuthUser(check.user);
                      const dial = COUNTRY_DIAL_OPTIONS.find(c => c.code === selectedCountry)?.dialCode || '+226';
                      const fullWhatsapp = whatsappNumber.startsWith('+') ? whatsappNumber : `${dial} ${whatsappNumber.trim()}`;
                      syncAuthProfileWithSupabase({
                        userId: check.user.uid,
                        email: check.user.email || emailInput.trim(),
                        fullName: fullName.trim() || check.user.displayName || 'Utilisateur Nanasore',
                        whatsapp: fullWhatsapp
                      }).catch(() => {});
                      const liveUser = await getSupabaseCurrentUser().catch(() => null);
                      if (liveUser?.uid || passwordInput) {
                        setInfoMessage('✓ Adresse e-mail confirmée avec succès ! Définissez maintenant votre Master PIN à 4 chiffres.');
                        setStep('PIN_SETUP');
                      } else {
                        setInfoMessage('✓ Adresse e-mail confirmée ! Saisissez votre mot de passe pour créer votre Master PIN.');
                        setStep('LOGIN');
                      }
                    }}
                    className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isCheckingEmail ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Vérification auprès du serveur...</span>
                      </>
                    ) : (
                      <span>J'ai validé mon email • Continuer</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setIsResending(true);
                      setErrorMessage(null);
                      const ok = await resendVerificationEmail(emailInput.trim());
                      setIsResending(false);
                      if (ok) {
                        setInfoMessage('✓ Nouveau lien de confirmation envoyé ! Vérifiez votre boîte de réception et vos spams.');
                      } else {
                        setErrorMessage("Impossible de renvoyer l'e-mail pour le moment. Patientez une minute ou vérifiez l'adresse saisie.");
                      }
                    }}
                    disabled={isResending || isCheckingEmail}
                    className="w-full py-2 rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-50 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    {isResending ? 'Envoi...' : 'Renvoyer le lien'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playTapBeep();
                      setErrorMessage(null);
                      setInfoMessage(null);
                      setStep('LOGIN');
                    }}
                    className="w-full py-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 transition cursor-pointer"
                  >
                    ← Retour à la connexion
                  </button>
                </div>
              </div>
            )}

            {/* ------------------------------------------------------------- */}
            {/* CAS 5 : NOUVEAU MOT DE PASSE (RÉINITIALISATION VIA EMAIL)     */}
            {/* ------------------------------------------------------------- */}
            {step === 'RESET_PASSWORD' && (
              <div className="space-y-5 animate-in fade-in duration-200">
                <div className="text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-black uppercase tracking-wider mb-2">
                    <Lock className="w-3.5 h-3.5 text-blue-600" />
                    <span>Sécurité du Compte</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    Nouveau mot de passe
                  </h2>
                  <p className="text-xs text-slate-500 mt-1">
                    Définissez votre nouveau mot de passe pour reprendre le contrôle sécurisé de votre espace.
                  </p>
                </div>

                {newPasswordSuccessMsg && (
                  <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs flex items-center gap-2 animate-in fade-in">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                    <span>{newPasswordSuccessMsg}</span>
                  </div>
                )}

                {newPasswordErrorMsg && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs flex items-center gap-2 animate-in fade-in">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{newPasswordErrorMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSaveNewPassword} className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Nouveau mot de passe
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPasswordInput}
                        onChange={(e) => setNewPasswordInput(e.target.value)}
                        placeholder="Au moins 6 caractères"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition outline-none pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-slate-700">
                      Confirmer le nouveau mot de passe
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmNewPasswordInput}
                        onChange={(e) => setConfirmNewPasswordInput(e.target.value)}
                        placeholder="Retapez votre mot de passe"
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:border-blue-600 focus:ring-4 focus:ring-blue-100 transition outline-none pr-10"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSavingNewPassword}
                    className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-black text-sm shadow-lg shadow-blue-500/25 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {isSavingNewPassword ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Mise à jour sécurisée...</span>
                      </>
                    ) : (
                      <>
                        <span>Valider mon nouveau mot de passe</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => { playTapBeep(); setStep('LOGIN'); }}
                      className="text-xs font-bold text-slate-500 hover:text-blue-600 transition cursor-pointer"
                    >
                      ← Revenir à la page de connexion
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>

          {/* Pied de Carte Droite : Mode Démo & Mentions Légales */}
          <div className="pt-6 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
            <button
              type="button"
              onClick={() => { playTapBeep(); onContinueDemo(); }}
              className="text-blue-600 hover:underline font-bold cursor-pointer"
            >
              Explorer en Mode Démo →
            </button>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveLegalDoc('LEGAL_MENTIONS')}
                className="hover:text-slate-600 transition cursor-pointer"
              >
                CGU/CGV
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => setActiveLegalDoc('PRIVACY_POLICY')}
                className="hover:text-slate-600 transition cursor-pointer"
              >
                Confidentialité
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => setActiveLegalDoc('AMBASSADOR_RULES')}
                className="hover:text-slate-600 transition cursor-pointer"
              >
                Ambassadeurs
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modale Mot de Passe Oublié */}
      {showForgotPasswordModal && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in"
          onClick={() => setShowForgotPasswordModal(false)}
        >
          <div 
            className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-slate-900">
                Réinitialiser votre mot de passe
              </h3>
              <button
                type="button"
                onClick={() => setShowForgotPasswordModal(false)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Saisissez votre adresse email pour recevoir un lien sécurisé de réinitialisation.
            </p>
            {resetSuccessMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs">
                {resetSuccessMsg}
              </div>
            )}
            {resetErrorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 text-rose-800 text-xs">
                {resetErrorMsg}
              </div>
            )}
            <form onSubmit={handleSendResetPassword} className="space-y-3">
              <input
                type="email"
                required
                value={resetEmailInput}
                onChange={(e) => setResetEmailInput(e.target.value)}
                placeholder="nom@exemple.com"
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600"
              />
              <button
                type="submit"
                disabled={isSendingReset}
                className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow transition cursor-pointer disabled:opacity-50"
              >
                {isSendingReset ? 'Envoi...' : 'Envoyer le lien'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modale Mentions Légales & Confidentialité */}
      <LegalDocModal
        isOpen={activeLegalDoc !== null}
        initialDoc={activeLegalDoc || 'LEGAL_MENTIONS'}
        onClose={() => setActiveLegalDoc(null)}
        legalConfig={legalConfig}
      />
    </div>
  );
};

export default WelcomeAuthScreen;
