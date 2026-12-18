/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable jsx-a11y/anchor-is-valid */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable no-nested-ternary */
/* eslint-disable consistent-return */
import {
  Alert,
  Box,
  Card,
  Container,
  Stack,
  Grid,
  useMediaQuery,
  useTheme,
  Typography,
  CircularProgress,
  IconButton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogContentText,
  Chip,
  Snackbar,
  Link,
} from '@mui/material';
import HistoryIcon from '@mui/icons-material/History';
import PdfIcon from '@mui/icons-material/PictureAsPdf';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ExtensionIcon from '@mui/icons-material/Extension';
import WarningIcon from '@mui/icons-material/Warning';
import CloudIcon from '@mui/icons-material/Cloud';
import HelpIcon from '@mui/icons-material/HelpOutlined';
import FavoriteIcon from '@mui/icons-material/Favorite';
import ArticleIcon from '@mui/icons-material/Article';
import SubjectIcon from '@mui/icons-material/Subject';
import FolderIcon from '@mui/icons-material/Folder';
import Button from '@mui/material/Button';
import React from 'react';
import { useHistory, useLocation, Prompt } from 'react-router-dom';
import type { Location } from 'history';
import Select, { StylesConfig } from 'react-select';
import CreatableSelect from 'react-select/creatable';
import { formatGroupLabel } from 'react-select/src/builtins';
import {
  convertToFoundry,
  downloadFoundryJSON,
  FOUNDRY_CORE_VERSION,
  FOUNDRY_SYSTEM_VERSION,
} from '@/2foundry';
import Bag from '@/interfaces/Bag';
import preparePDF from '@/functions/downloadSheetPdf';
import { takeImportedSheet } from '@/functions/importedSheetHandoff';
import { Atributo } from '../../data/systems/tormenta20/atributos';
import {
  dataRegistry,
  RaceWithSupplement,
  ClassWithSupplement,
  OriginWithSupplement,
} from '../../data/registry';
import SelectOptions from '../../interfaces/SelectedOptions';
import Race from '../../interfaces/Race';
import Result from '../SheetResult/Result';
import {
  SupplementId,
  SUPPLEMENT_METADATA,
} from '../../types/supplement.types';

import generateRandomSheet, {
  generateEmptySheet,
  applyManualLevelUp,
  restoreSpellPath,
} from '../../functions/general';
import { recalculateSheet } from '../../functions/recalculateSheet';
import { applyRaceCustomizationToSheet } from '../../functions/applyRaceCustomizationToSheet';
import {
  rehydrateSheet,
  isSheetIntegrityError,
} from '../../functions/sheetPayloadOptimizer';
import CharacterSheet from '../../interfaces/CharacterSheet';
import { getAgeExtraLevels } from '../../premium/functions/ages';

import '../../assets/css/mainScreen.css';
import roles from '../../data/systems/tormenta20/roles';
import { raceHasOrigin } from '../../data/systems/tormenta20/origins';
import getSelectTheme from '../../functions/style';
import {
  allDivindadeNames,
  divindadeDisplayNames,
} from '../../interfaces/Divindade';
import { HistoricI } from '../../interfaces/Historic';
import { MAX_CHARACTERS_LIMIT } from '../../store/slices/sheetStorage/sheetStorage';
import { useAuth } from '../../hooks/useAuth';
import { useContentSupplements } from '../../hooks/useContentSupplements';
import { getMissingRuntimeSupplements } from '../../functions/contentSources';
import SheetUnavailable from './SheetUnavailable';
import { useSheets } from '../../hooks/useSheets';
import { useAlert } from '../../hooks/useDialog';
import { useSheetLimit } from '../../hooks/useSheetLimit';
import { useAuthContext } from '../../contexts/AuthContext';
import { useSubscription } from '../../hooks/useSubscription';
import { SubscriptionTier } from '../../types/subscription.types';
import SheetsService, {
  CreateSheetRequest,
  UpdateSheetRequest,
} from '../../services/sheets.service';
import SimpleResult from '../SimpleResult';
import Historic from './Historic';
import GolemDespertoCustomizationModal from '../GolemDespertoCustomizationModal';
import DuendeCustomizationModal from '../DuendeCustomizationModal';
import MoreauCustomizationModal from '../MoreauCustomizationModal';
import CharacterCreationWizardModal from '../CharacterCreationWizard/CharacterCreationWizardModal';
import LevelUpWizardModal from '../LevelUpWizard/LevelUpWizardModal';
import { applyGolemDespertoCustomization } from '../../data/systems/tormenta20/ameacas-de-arton/races/golem-desperto';
import { applyDuendeCustomization } from '../../data/systems/tormenta20/herois-de-arton/races/duende';
import { applyMoreauCustomization } from '../../data/systems/tormenta20/ameacas-de-arton/races/moreau';
import Skill from '../../interfaces/Skills';
import SheetLimitDialog from '../common/SheetLimitDialog';
import { FolderInfo } from '../ThreatGenerator/ThreatViewCloudWrapper';
import {
  CharacterCreationLayout,
  RandomSheetForm,
  NewSheetForm,
  ActiveContentBar,
  CreationMode,
} from './CharacterCreation';

// localStorage key for persisting creation mode
const CREATION_MODE_KEY = 'fdnLastCreationMode';

/** Teto de nível do sistema — o mesmo do seletor de nível do formulário. */
const MAX_LEVEL = 20;

type SelectedOption = {
  value: string;
  label: string;
  supplementId?: SupplementId;
  supplementName?: string;
  /** Status divino (1-5) — presente apenas nas divindades menores. */
  statusDivino?: number;
};

type MainScreenProps = {
  isDarkMode: boolean;
};

/**
 * Componente customizado para renderizar opções do select com badge de suplemento
 */
// Deuses maiores primeiro, depois os de suplemento — cada grupo em ordem
// alfabética.
const byLabel = (a: { label: string }, b: { label: string }) =>
  a.label.localeCompare(b.label, 'pt-BR');

const formatOptionLabel = (option: SelectedOption) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
    <span>{option.label}</span>
    {option.statusDivino !== undefined && (
      <Chip
        label={`Deus menor · Status ${option.statusDivino}`}
        size='small'
        sx={{
          height: '20px',
          fontSize: '0.75rem',
          backgroundColor: 'secondary.main',
          color: 'secondary.contrastText',
        }}
      />
    )}
    {option.supplementId &&
      option.supplementId !== SupplementId.TORMENTA20_CORE && (
        <Chip
          label={option.supplementName}
          size='small'
          sx={{
            height: '20px',
            fontSize: '0.75rem',
            backgroundColor: 'primary.main',
            color: 'primary.contrastText',
          }}
        />
      )}
  </div>
);

const saveSheetOnHistoric = (
  sheet: CharacterSheet,
  isAuthenticated: boolean,
  cloudSheetsCount: number,
  onLimitReached?: () => void
) => {
  const ls = localStorage;
  const lsHistoric = ls.getItem('fdnHistoric');
  const historic: HistoricI[] = lsHistoric ? JSON.parse(lsHistoric) : [];

  // Verifica se já existe no histórico (atualização)
  const existingIndex = historic.findIndex((item) => item.id === sheet.id);

  if (existingIndex !== -1) {
    // Atualiza ficha existente
    historic[existingIndex] = {
      sheet,
      date: new Date().toLocaleDateString('pt-BR'),
      id: sheet.id,
    };
  } else {
    // Se usuário autenticado, verifica limite na nuvem; caso contrário, verifica localStorage
    const currentCount = isAuthenticated ? cloudSheetsCount : historic.length;

    // Se usuário autenticado, a verificação de limite será feita no backend
    // Apenas verifica no frontend se não estiver autenticado
    if (!isAuthenticated && currentCount >= MAX_CHARACTERS_LIMIT) {
      if (onLimitReached) {
        onLimitReached();
      }
      return;
    }

    // Se há mais de 100 fichas, remove a mais antiga para evitar QuotaExceededError
    if (historic.length >= 100) {
      historic.shift(); // Remove o primeiro (mais antigo)
    }

    historic.push({
      sheet,
      date: new Date().toLocaleDateString('pt-BR'),
      id: sheet.id,
    });
  }

  try {
    ls.setItem('fdnHistoric', JSON.stringify(historic));
  } catch (error) {
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      // Se ainda assim exceder a quota, remove mais fichas antigas até conseguir salvar
      while (historic.length > 0) {
        historic.shift();
        try {
          ls.setItem('fdnHistoric', JSON.stringify(historic));
          break;
        } catch {
          // Continua removendo
        }
      }
    }
  }
};

const updateSheetInHistoric = (updatedSheet: CharacterSheet) => {
  const ls = localStorage;
  const lsHistoric = ls.getItem('fdnHistoric');
  const historic: HistoricI[] = lsHistoric ? JSON.parse(lsHistoric) : [];

  // Find and update the existing sheet in historic
  const sheetIndex = historic.findIndex(
    (entry) => entry.id === updatedSheet.id
  );
  if (sheetIndex !== -1) {
    historic[sheetIndex] = {
      sheet: updatedSheet,
      date: historic[sheetIndex].date, // Keep original date
      id: updatedSheet.id,
    };
  } else {
    // Sheet not found in historic - create a new entry as fallback
    historic.push({
      sheet: updatedSheet,
      date: new Date().toLocaleDateString('pt-BR'),
      id: updatedSheet.id,
    });
  }

  try {
    ls.setItem('fdnHistoric', JSON.stringify(historic));
    return true;
  } catch (error) {
    if (error instanceof Error && error.name === 'QuotaExceededError') {
      while (historic.length > 1) {
        const oldestOtherIndex = historic.findIndex(
          (entry) => entry.id !== updatedSheet.id
        );
        if (oldestOtherIndex === -1) break;
        historic.splice(oldestOtherIndex, 1);
        try {
          ls.setItem('fdnHistoric', JSON.stringify(historic));
          return true;
        } catch {
          // Continue removing oldest entries
        }
      }
    }
  }
  return false;
};

// Versão serializável da ficha para a nuvem (sem os métodos da classe Bag).
const toCloudSheetData = (sheet: CharacterSheet) =>
  ({
    ...sheet,
    bag: {
      equipments: sheet.bag?.equipments ?? {},
      spaces: sheet.bag?.spaces ?? 0,
      armorPenalty: sheet.bag?.armorPenalty ?? 0,
      displayOrder: sheet.bag?.displayOrder ?? [],
    },
  } as unknown as CreateSheetRequest['sheetData'] &
    UpdateSheetRequest['sheetData']);

const MainScreen: React.FC<MainScreenProps> = ({ isDarkMode }) => {
  const theme = useTheme();
  const history = useHistory();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const isSmall = useMediaQuery(theme.breakpoints.down('sm'));
  const { isAuthenticated, user } = useAuth();
  // Fontes de conteúdo ativas (suplementos oficiais + suplementos runtime).
  const contentSupplements = useContentSupplements();
  const {
    openLoginModal,
    registerUnsavedChangesChecker,
    unregisterUnsavedChangesChecker,
  } = useAuthContext();
  const {
    sheets,
    createSheet: createSheetAction,
    updateSheet: updateSheetAction,
  } = useSheets();
  const { showAlert, AlertDialog } = useAlert();
  const { tier, isSupporter } = useSubscription();
  const { totalSheets, maxSheets, canCreate } = useSheetLimit();
  const [showLimitDialog, setShowLimitDialog] = React.useState(false);
  const [showCloudSaveNotice, setShowCloudSaveNotice] = React.useState(false);
  const [pendingGenerateAction, setPendingGenerateAction] = React.useState<
    'random' | 'empty' | null
  >(null);
  const [selectedOptions, setSelectedOptions] = React.useState<SelectOptions>({
    nivel: 1,
    classe: '',
    raca: '',
    origin: '',
    devocao: { label: 'Não devoto', value: '--' },
    gerarItens: 'nao-gerar',
    supplements: contentSupplements,
  });

  const [simpleSheet, setSimpleSheet] = React.useState(false);

  const [randomSheet, setRandomSheet] = React.useState<CharacterSheet>();
  const [showHistoric, setShowHistoric] = React.useState(false);
  const [loadingPDF, setLoadingPDF] = React.useState(false);
  const [loadingFoundry, setLoadingFoundry] = React.useState(false);
  const [loadingSaveToCloud, setLoadingSaveToCloud] = React.useState(false);
  const [sheetSavedToCloud, setSheetSavedToCloud] = React.useState(false);
  const [cloudSheetId, setCloudSheetId] = React.useState<string | null>(null);
  // Ficha que chegou da importação de uma build: a tela rola até ela.
  const [scrollToSheet, setScrollToSheet] = React.useState(false);
  const sheetAnchorRef = React.useRef<HTMLDivElement>(null);
  const [showUnsavedDialog, setShowUnsavedDialog] = React.useState(false);
  // Destino inteiro (caminho, busca, âncora e `state`): sem o `state`, telas
  // que recebem dados pela navegação abriam vazias depois de "Sair Sem Salvar".
  const [pendingNavigation, setPendingNavigation] =
    React.useState<Location | null>(null);
  const [showGolemDespertoModal, setShowGolemDespertoModal] =
    React.useState(false);
  const [pendingGolemDespertoSheet, setPendingGolemDespertoSheet] =
    React.useState<CharacterSheet | null>(null);
  const [showDuendeModal, setShowDuendeModal] = React.useState(false);
  const [pendingDuendeSheet, setPendingDuendeSheet] =
    React.useState<CharacterSheet | null>(null);
  const [showMoreauModal, setShowMoreauModal] = React.useState(false);
  const [pendingMoreauSheet, setPendingMoreauSheet] =
    React.useState<CharacterSheet | null>(null);
  // Track if customization modal is shown before wizard (manual creation flow)
  const [pendingWizardAfterCustomization, setPendingWizardAfterCustomization] =
    React.useState(false);
  // Store race customization choices for use in wizard/sheet generation
  const [raceCustomization, setRaceCustomization] = React.useState<{
    // Golem Desperto
    golemChassis?: string;
    golemEnergySource?: string;
    golemSize?: string;
    // Duende
    duendeNature?: string;
    duendeSize?: string;
    duendeBonusAttributes?: Atributo[];
    duendePresentes?: string[];
    duendeTabuSkill?: Skill;
    // Moreau
    moreauHeritage?: string;
    moreauBonusAttributes?: Atributo[];
  }>({});
  const [wizardModalOpen, setWizardModalOpen] = React.useState(false);
  const [levelUpWizardModalOpen, setLevelUpWizardModalOpen] =
    React.useState(false);
  const [pendingLevel1Sheet, setPendingLevel1Sheet] =
    React.useState<CharacterSheet | null>(null);
  // Alvo do assistente de evolução. Normalmente é o nível pedido no formulário,
  // mas Idades Variadas soma os níveis extras da faixa etária (Maduro +1,
  // Velho +2, Ancião +3), decidida dentro do assistente de criação.
  const [pendingTargetLevel, setPendingTargetLevel] = React.useState<
    number | null
  >(null);

  // Support CTA states
  const [showSupportSnackbar, setShowSupportSnackbar] = React.useState(false);
  const [showSupportNudge, setShowSupportNudge] = React.useState(false);
  const [sheetGenCount, setSheetGenCount] = React.useState(0);

  // Creation mode state with localStorage persistence
  const [creationMode, setCreationMode] = React.useState<CreationMode>(() => {
    const savedMode = localStorage.getItem(CREATION_MODE_KEY);
    if (savedMode === 'random' || savedMode === 'manual') {
      return savedMode;
    }
    return 'selection';
  });

  // Persist creation mode to localStorage
  const handleCreationModeChange = (mode: CreationMode) => {
    setCreationMode(mode);
    if (mode !== 'selection') {
      localStorage.setItem(CREATION_MODE_KEY, mode);
    }
  };

  // Use ref to bypass navigation blocking immediately without waiting for state updates
  const allowNavigationRef = React.useRef(false);

  const location = useLocation<{ cloudSheet?: any; folderInfo?: FolderInfo }>();
  // Caminho atual para o guarda de navegação (o callback do <Prompt> recebe
  // só o destino).
  const currentPathnameRef = React.useRef(location.pathname);
  currentPathnameRef.current = location.pathname;

  // Capture folder context on mount (location.state is cleared by history.replace
  // in the cloud-sheet edit flow, so it must be read via lazy initializer)
  const [targetFolder] = React.useState<FolderInfo | null>(
    () => location.state?.folderInfo ?? null
  );

  // Get races and classes based on user's enabled supplements
  // Default to TORMENTA20_CORE for non-authenticated users
  const userSupplements = contentSupplements;
  const RACAS = dataRegistry.getRacesWithSupplementInfo(userSupplements);
  const CLASSES = dataRegistry.getClassesWithSupplementInfo(userSupplements);

  // Navigate to supplement configuration (logged in) or open login (logged out)
  const handleConfigureSupplements = React.useCallback(() => {
    if (isAuthenticated && user?.username) {
      history.push(`/perfil/${user.username}#suplementos`);
    } else {
      openLoginModal();
    }
  }, [isAuthenticated, user?.username, history, openLoginModal]);

  // Sync selectedOptions.supplements when content sources change
  React.useEffect(() => {
    setSelectedOptions((prev) => ({
      ...prev,
      supplements: contentSupplements,
    }));
  }, [contentSupplements]);

  // Load cloud sheet on mount if passed via navigation state.
  // O state da navegação (MyCharactersPage "Editar") carrega a ficha da
  // LISTAGEM LEVE — projeção só com metadados, SEM atributos/skills/bag.
  // Tratá-la como ficha completa fazia o normalizeSheet zerar tudo e o
  // primeiro save gravar a ficha zerada na nuvem (bug do wipe, jul/2026).
  // Por isso buscamos a ficha completa por id — o getSheetById também semeia
  // o baseline do delta, evitando um PUT completo cego no próximo save.
  React.useEffect(() => {
    const stateCloudSheet = location.state?.cloudSheet;
    if (!stateCloudSheet?.id) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const fullSheet = await SheetsService.getSheetById(stateCloudSheet.id);
        if (cancelled) return;
        // Create a deep copy to avoid read-only object issues
        const parsed = JSON.parse(
          JSON.stringify(fullSheet.sheetData)
        ) as CharacterSheet;

        // Rehydrate stripped sheet data (reconstruct catalog fields from registry)
        const sheet = rehydrateSheet(
          parsed as unknown as Record<string, unknown>,
          userSupplements
        );

        // Restore Bag class methods
        sheet.bag = Bag.fromStored(sheet.bag);

        // Restore spellPath functions if the class has spellcasting
        restoreSpellPath(sheet, CLASSES);

        setRandomSheet(sheet);
        setSheetSavedToCloud(true); // It came from cloud, so it's already saved
        setCloudSheetId(fullSheet.id); // Store the cloud sheet ID for updates
      } catch {
        if (!cancelled) {
          showAlert(
            'Não foi possível carregar a ficha da nuvem. Tente novamente.',
            'Erro'
          );
        }
      } finally {
        if (!cancelled) {
          // Clear the state to prevent reloading on subsequent renders
          history.replace('/criar-ficha', {});
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [location.state]);

  // Warn before leaving if sheet is not saved to cloud (refresh/close tab)
  // Note: Browser security forces native alert for beforeunload
  React.useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (randomSheet && !sheetSavedToCloud && !showHistoric) {
        e.preventDefault();
        e.returnValue =
          'Você tem uma ficha não salva na nuvem. Deseja sair mesmo assim?';
        return e.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [randomSheet, sheetSavedToCloud, showHistoric]);

  // Register unsaved changes checker for logout flow
  React.useEffect(() => {
    registerUnsavedChangesChecker(() =>
      Boolean(randomSheet && !sheetSavedToCloud && !showHistoric)
    );
    return () => unregisterUnsavedChangesChecker();
  }, [
    randomSheet,
    sheetSavedToCloud,
    showHistoric,
    registerUnsavedChangesChecker,
    unregisterUnsavedChangesChecker,
  ]);

  // For empty sheets, user must select a specific deity option (not "Aleatório")
  // Valid options: specific deity, "Não devoto" (--), or "Qualquer divindade" (**)
  const canGenerateEmptySheet =
    selectedOptions.classe &&
    selectedOptions.raca &&
    (raceHasOrigin(selectedOptions.raca) ? selectedOptions.origin : true) &&
    selectedOptions.nivel &&
    selectedOptions.devocao.value !== ''; // Empty value means "Aleatório" mode

  // Check if cloud save notice should be shown (once per 24h for non-authenticated users)
  const CLOUD_NOTICE_KEY = 'fdnCloudNoticeLastShown';
  const shouldShowCloudNotice = React.useCallback(() => {
    if (isAuthenticated) return false;

    const lastShown = localStorage.getItem(CLOUD_NOTICE_KEY);
    if (!lastShown) return true;

    const lastShownDate = new Date(lastShown);
    const now = new Date();
    const hoursDiff =
      (now.getTime() - lastShownDate.getTime()) / (1000 * 60 * 60);

    return hoursDiff >= 24;
  }, [isAuthenticated]);

  const markCloudNoticeShown = () => {
    localStorage.setItem(CLOUD_NOTICE_KEY, new Date().toISOString());
  };

  // Track sheet generation count and show support nudge for non-supporters
  const trackSheetGeneration = () => {
    if (isSupporter) return;

    const GENERATION_COUNT_KEY = 'fdnSheetGenCount';
    const NUDGE_LAST_SHOWN_KEY = 'fdnSupportNudgeLastShown';
    const count =
      parseInt(localStorage.getItem(GENERATION_COUNT_KEY) || '0', 10) + 1;
    localStorage.setItem(GENERATION_COUNT_KEY, String(count));
    setSheetGenCount(count);

    // Show nudge every 5 sheets, with a 30-day cooldown
    if (count % 5 === 0) {
      const lastShown = localStorage.getItem(NUDGE_LAST_SHOWN_KEY);
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      if (!lastShown || Date.now() - parseInt(lastShown, 10) > thirtyDaysMs) {
        setShowSupportNudge(true);
        localStorage.setItem(NUDGE_LAST_SHOWN_KEY, String(Date.now()));
      }
    }
  };

  const executeRandomGeneration = () => {
    setShowHistoric(false);
    const presentation = document.getElementById('presentation');
    if (presentation) {
      setInterval(() => {
        presentation.style.opacity = '0';
        presentation.style.display = 'none';
      }, 200);
    }
    const anotherRandomSheet = generateRandomSheet(selectedOptions);

    // Check if it's a Golem Desperto and show customization modal
    if (anotherRandomSheet.raca.name === 'Golem Desperto') {
      setPendingGolemDespertoSheet(anotherRandomSheet);
      setShowGolemDespertoModal(true);
      return; // Don't set the sheet yet - wait for modal confirmation
    }

    // Check if it's a Duende and show customization modal
    if (anotherRandomSheet.raca.name === 'Duende') {
      setPendingDuendeSheet(anotherRandomSheet);
      setShowDuendeModal(true);
      return; // Don't set the sheet yet - wait for modal confirmation
    }

    // Check if it's a Moreau and show customization modal
    if (anotherRandomSheet.raca.name === 'Moreau') {
      setPendingMoreauSheet(anotherRandomSheet);
      setShowMoreauModal(true);
      return; // Don't set the sheet yet - wait for modal confirmation
    }

    // Always save to local storage (historic)
    saveSheetOnHistoric(
      anotherRandomSheet,
      isAuthenticated,
      sheets.length,
      () =>
        showAlert(
          `Você atingiu o limite máximo de ${MAX_CHARACTERS_LIMIT} personagens no histórico local. Remova uma ficha para salvar uma nova.`,
          'Limite Atingido'
        )
    );

    // Don't save to cloud automatically - user will decide
    setRandomSheet(anotherRandomSheet);
    setSheetSavedToCloud(false); // Mark as not saved to cloud yet
    setCloudSheetId(null); // Ficha nova: não é a da nuvem carregada antes

    trackSheetGeneration();
  };

  const onClickGenerate = async () => {
    // Check sheet limit for authenticated users
    if (isAuthenticated && !canCreate) {
      setShowLimitDialog(true);
      return;
    }

    // Show cloud save notice for non-authenticated users (once per 24h)
    if (shouldShowCloudNotice()) {
      setPendingGenerateAction('random');
      setShowCloudSaveNotice(true);
      return;
    }

    executeRandomGeneration();
  };

  const executeEmptyGeneration = () => {
    // Check if race needs customization BEFORE opening wizard
    // This allows customization choices to affect wizard steps (like attribute bonuses)

    // Check for Golem Desperto
    if (selectedOptions.raca === 'Golem Desperto') {
      setPendingWizardAfterCustomization(true);
      setShowGolemDespertoModal(true);
      return;
    }

    // Check for Duende
    if (selectedOptions.raca === 'Duende') {
      setPendingWizardAfterCustomization(true);
      setShowDuendeModal(true);
      return;
    }

    // Check for Moreau
    if (selectedOptions.raca === 'Moreau') {
      setPendingWizardAfterCustomization(true);
      setShowMoreauModal(true);
      return;
    }

    // No customization needed - open wizard directly
    setWizardModalOpen(true);
  };

  const handleCloudNoticeContinue = () => {
    markCloudNoticeShown();
    setShowCloudSaveNotice(false);

    // Execute the pending action
    if (pendingGenerateAction === 'random') {
      executeRandomGeneration();
    } else if (pendingGenerateAction === 'empty') {
      executeEmptyGeneration();
    }
    setPendingGenerateAction(null);
  };

  const handleCloudNoticeCreateAccount = () => {
    markCloudNoticeShown();
    setShowCloudSaveNotice(false);
    setPendingGenerateAction(null);
    openLoginModal();
  };

  const onClickGenerateEmptySheet = async () => {
    // Check sheet limit for authenticated users
    if (isAuthenticated && !canCreate) {
      setShowLimitDialog(true);
      return;
    }

    // Show cloud save notice for non-authenticated users (once per 24h)
    if (shouldShowCloudNotice()) {
      setPendingGenerateAction('empty');
      setShowCloudSaveNotice(true);
      return;
    }

    executeEmptyGeneration();
  };

  const finalizeSheet = (sheet: CharacterSheet) => {
    // Always save to local storage (historic)
    saveSheetOnHistoric(sheet, isAuthenticated, sheets.length, () =>
      showAlert(
        `Você atingiu o limite máximo de ${MAX_CHARACTERS_LIMIT} personagens no histórico local. Remova uma ficha para salvar uma nova.`,
        'Limite Atingido'
      )
    );

    // Don't save to cloud automatically - user will decide
    setRandomSheet(sheet);
    setSheetSavedToCloud(false); // Mark as not saved to cloud yet
    setCloudSheetId(null); // Ficha nova: não é a da nuvem carregada antes

    trackSheetGeneration();
  };

  // Ficha criada fora daqui (importação de uma build): segue o caminho do fim
  // do assistente. Sem entrega, este efeito não faz nada.
  React.useEffect(() => {
    const imported = takeImportedSheet();
    if (!imported) return;
    finalizeSheet(imported);
    // Quem acabou de responder o stepper vai direto para a ficha, sem passar
    // pelo formulário (a ficha gerada aqui pelo formulário fica como sempre).
    setScrollToSheet(true);
  }, []);

  React.useEffect(() => {
    if (!scrollToSheet || !randomSheet) return;
    sheetAnchorRef.current?.scrollIntoView({ block: 'start' });
    setScrollToSheet(false);
  }, [scrollToSheet, randomSheet]);

  const handleWizardConfirm = (
    wizardSelections: import('@/interfaces/WizardSelections').WizardSelections
  ) => {
    try {
      // Generate level 1 sheet with wizard selections and race customization
      const level1Sheet = generateEmptySheet(
        selectedOptions,
        wizardSelections,
        raceCustomization
      );
      level1Sheet.bag = new Bag(level1Sheet.bag?.equipments);

      // Only close wizard after successful generation
      setWizardModalOpen(false);
      setShowHistoric(false);
      const presentation = document.getElementById('presentation');
      if (presentation) {
        setInterval(() => {
          presentation.style.opacity = '0';
          presentation.style.display = 'none';
        }, 200);
      }

      // Clear race customization after use
      setRaceCustomization({});

      // Idades Variadas (Heróis de Arton): Maduro, Velho e Ancião começam com
      // níveis adicionais em relação ao resto do grupo. O alvo do assistente de
      // evolução passa a ser o nível pedido + os extras da faixa (teto 20).
      // Só a regra opcional concede níveis; o envelhecimento do livro básico
      // mexe em atributos e nada mais.
      const ageExtraLevels = wizardSelections.variedAges
        ? getAgeExtraLevels(wizardSelections.ageBracket)
        : 0;
      const effectiveLevel = Math.min(
        MAX_LEVEL,
        selectedOptions.nivel + ageExtraLevels
      );
      setPendingTargetLevel(effectiveLevel);

      // If level > 1, open level up wizard modal
      if (effectiveLevel > 1) {
        setPendingLevel1Sheet(level1Sheet);
        setLevelUpWizardModalOpen(true);
        return;
      }

      // Level 1 character - finalize immediately
      finalizeSheet(level1Sheet);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Erro ao gerar ficha:', error);
      showAlert(
        'Ocorreu um erro ao gerar a ficha. Por favor, tente novamente.',
        'Erro na Geração'
      );
    }
  };

  const handleLevelUpWizardConfirm = (
    levelUpSelections: import('@/interfaces/WizardSelections').LevelUpSelections[]
  ) => {
    if (!pendingLevel1Sheet) {
      setLevelUpWizardModalOpen(false);
      return;
    }

    try {
      // Aplica todas as seleções numa cópia local; só finaliza a ficha se
      // tudo der certo — uma exceção no meio (ex.: poder de classe não
      // encontrado) não pode finalizar uma ficha parcial. Espelha o guard de
      // handleLevelUpConfirm em Result.tsx.
      let finalSheet = pendingLevel1Sheet;
      levelUpSelections.forEach((levelSelection) => {
        finalSheet = applyManualLevelUp(finalSheet, levelSelection);
      });

      // Reset current PV/PM to undefined so recalculateSheet sets them to the new max
      // This is safe because we're in initial character creation, not gameplay
      finalSheet.currentPV = undefined;
      finalSheet.currentPM = undefined;

      // Recalculate sheet to apply attribute bonuses to PM/PV
      finalSheet = recalculateSheet(finalSheet);

      setLevelUpWizardModalOpen(false);

      // Finalize the sheet
      finalizeSheet(finalSheet);
      setPendingLevel1Sheet(null);
    } catch (error) {
      setLevelUpWizardModalOpen(false);
      const message =
        error instanceof Error ? error.message : 'Erro desconhecido';
      // eslint-disable-next-line no-console
      console.error('Erro ao subir de nível na criação:', error);
      showAlert(`Não foi possível subir de nível: ${message}`, 'Erro');
    }
  };

  const handleLevelUpWizardCancel = () => {
    setLevelUpWizardModalOpen(false);
    setPendingLevel1Sheet(null);
  };

  // Handle save to cloud (explicit user action)
  const handleSaveToCloud = async () => {
    if (!randomSheet) return;

    // If not authenticated, redirect to login
    if (!isAuthenticated) {
      history.push('/');
      showAlert(
        'Faça login para salvar suas fichas na nuvem e acessá-las de qualquer dispositivo.',
        'Login Necessário'
      );
      return;
    }

    // Check if this is a new sheet (not updating existing) and limit reached
    const isNewSheet = !cloudSheetId; // If no cloudSheetId, it's a new sheet
    if (isNewSheet && !canCreate) {
      setShowLimitDialog(true);
      return;
    }

    setLoadingSaveToCloud(true);
    try {
      if (cloudSheetId) {
        // Ficha já está na nuvem: atualiza em vez de criar uma duplicata.
        await updateSheetAction(cloudSheetId, {
          name: randomSheet.nome,
          sheetData: toCloudSheetData(randomSheet),
          image: randomSheet.imageUrl,
        }).unwrap();
      } else {
        const created = await createSheetAction({
          name: randomSheet.nome || 'Personagem Gerado',
          sheetData: {
            ...toCloudSheetData(randomSheet),
            isThreat: false, // Generated characters are players, not threats
          },
          image: randomSheet.imageUrl,
          description: `Personagem gerado automaticamente (Nível ${randomSheet.nivel})`,
          folderId: targetFolder?.folderId ?? undefined,
        }).unwrap();
        // Sem o id, as edições seguintes nesta tela não chegavam à nuvem.
        setCloudSheetId(created.id);
      }
      setSheetSavedToCloud(true);
      showAlert(
        'Ficha salva na nuvem com sucesso! Você pode acessá-la em "Meus Personagens".\n\n⚠️ Antes de utilizar em jogo, confirme que todos os valores de sua ficha estão corretos. Nosso sistema pode cometer erros. Você pode alterar sua ficha à vontade.',
        'Sucesso'
      );
    } catch (error) {
      if (isSheetIntegrityError(error)) {
        showAlert(
          'Salvamento na nuvem bloqueado: a ficha em edição está incompleta (atributos/perícias/itens vazios). Recarregue a página — seus dados na nuvem foram preservados.',
          'Erro'
        );
      } else {
        showAlert('Erro ao salvar ficha na nuvem. Tente novamente.', 'Erro');
      }
    } finally {
      setLoadingSaveToCloud(false);
    }
  };

  const onClickSeeSheet = (sheet: CharacterSheet) => {
    setShowHistoric(false);
    const presentation = document.getElementById('presentation');
    if (presentation) {
      setInterval(() => {
        presentation.style.opacity = '0';
        presentation.style.display = 'none';
      }, 200);
    }

    // Restore Bag class methods
    sheet.bag = Bag.fromStored(sheet.bag);

    // Restore spellPath functions if the class has spellcasting
    restoreSpellPath(sheet, CLASSES);

    // Ficha do histórico local não está vinculada à da nuvem carregada antes.
    setCloudSheetId(null);

    // Also restore originalAbilities for proper level-based filtering
    if (!sheet.classe.originalAbilities && sheet.classe.abilities) {
      const originalClass = CLASSES.find((c) => {
        if (c.name !== sheet.classe.name) return false;
        const cSubname = c.subname || '';
        const sheetSubname = sheet.classe.subname || '';
        return cSubname === sheetSubname;
      });

      if (originalClass) {
        sheet.classe.originalAbilities = originalClass.abilities;
      }
    }

    setRandomSheet(sheet);
  };

  // `useSheets` devolve funções novas a cada render; o ref mantém o callback
  // abaixo estável sem perder a ação mais recente.
  const updateSheetActionRef = React.useRef(updateSheetAction);
  updateSheetActionRef.current = updateSheetAction;

  // Identidade estável: o reconciliador de efeitos do `Result` depende deste
  // callback, e uma função nova a cada render o fazia recalcular a ficha e
  // apagar as escolhas de um editor aberto (ex.: poderes) antes do Salvar.
  const handleSheetUpdate = React.useCallback(
    (updatedSheet: CharacterSheet) => {
      // Ensure the updated sheet has proper class methods restored
      restoreSpellPath(updatedSheet, CLASSES);

      setRandomSheet(updatedSheet);
      const savedLocally = updateSheetInHistoric(updatedSheet);

      // If this is a cloud sheet, update it in the database
      if (cloudSheetId) {
        return updateSheetActionRef
          .current(cloudSheetId, {
            name: updatedSheet.nome,
            sheetData: toCloudSheetData(updatedSheet),
            image: updatedSheet.imageUrl,
          })
          .unwrap()
          .then(() => true)
          .catch((err: unknown) => {
            if (isSheetIntegrityError(err)) {
              showAlert(
                'Salvamento na nuvem bloqueado: a ficha em edição está incompleta (atributos/perícias/itens vazios). Recarregue a página — seus dados na nuvem foram preservados.',
                'Erro'
              );
            }
            // Outros erros seguem o comportamento anterior (registrados no
            // slice de sheets, sem alerta bloqueante).
            return false;
          });
      }
      return Promise.resolve(savedLocally);
    },
    [cloudSheetId, showAlert]
  );

  const onClickShowHistoric = () => {
    const presentation = document.getElementById('presentation');
    if (presentation) {
      setInterval(() => {
        presentation.style.opacity = '0';
        presentation.style.display = 'none';
      }, 200);
    }
    setShowHistoric(true);
  };

  const onSelectRaca = (raca: SelectedOption | null) => {
    setSelectedOptions({ ...selectedOptions, raca: raca?.value ?? '' });
  };

  const onSelectClasse = (classe: SelectedOption | null) => {
    setSelectedOptions({
      ...selectedOptions,
      classe: classe?.value ?? '',
      devocao: { label: 'Não devoto', value: '--' },
    });
  };

  const onSelectOrigin = (origin: SelectedOption | null) => {
    setSelectedOptions({ ...selectedOptions, origin: origin?.value ?? '' });
  };

  const inSelectDivindade = (divindade: SelectedOption | null) => {
    setSelectedOptions({
      ...selectedOptions,
      devocao: divindade ?? { label: 'Todas as Divindades', value: '**' },
    });
  };

  const onSelectNivel = (nivel: SelectedOption | null) => {
    if (nivel) {
      const selectedNivel = parseInt(nivel.value, 10);
      setSelectedOptions({ ...selectedOptions, nivel: selectedNivel });
    }
  };

  const onSelectGerarItens = (opcao: SelectedOption | null) => {
    if (opcao) {
      setSelectedOptions({
        ...selectedOptions,
        gerarItens: opcao.value as
          | 'nao-gerar'
          | 'consumir-dinheiro'
          | 'sem-gastar-dinheiro',
      });
    }
  };

  // Memoize options arrays to prevent re-creation on every render
  // This fixes performance issues with react-select keyboard navigation
  const racas = React.useMemo<SelectedOption[]>(
    () =>
      RACAS.map((raca: RaceWithSupplement) => ({
        value: raca.name,
        label: raca.name,
        supplementId: raca.supplementId,
        supplementName: raca.supplementName,
      })),
    [RACAS]
  );

  const rolesopt = React.useMemo<SelectedOption[]>(
    () =>
      Object.keys(roles).map((role) => ({
        value: role,
        label: role,
      })),
    []
  );

  const classesopt = React.useMemo<SelectedOption[]>(
    () =>
      CLASSES.map((classe: ClassWithSupplement) => ({
        value: classe.name,
        label: classe.name,
        supplementId: classe.supplementId,
        supplementName: classe.supplementName,
      })),
    [CLASSES]
  );

  const niveis = React.useMemo<{ value: string; label: string }[]>(() => {
    const result: { value: string; label: string }[] = [];
    for (let index = 1; index < 21; index += 1) {
      result.push({
        value: index as unknown as string,
        label: `Nível ${index}`,
      });
    }
    return result;
  }, []);

  const opcoesGerarItens = React.useMemo(
    () => [
      { value: 'nao-gerar', label: 'Não gerar' },
      {
        value: 'consumir-dinheiro',
        label: 'Gerar consumindo dinheiro inicial',
      },
      { value: 'sem-gastar-dinheiro', label: 'Gerar sem gastar dinheiro' },
    ],
    []
  );

  // Combina origens do core com origens dos suplementos ativos
  const origens = React.useMemo<SelectedOption[]>(
    () =>
      dataRegistry
        .getOriginsBySupplements(userSupplements)
        .map((origin: OriginWithSupplement) => ({
          value: origin.name,
          label: origin.name,
          supplementId: origin.supplementId,
          supplementName: origin.supplementName,
        })),
    [userSupplements]
  );

  const divindades = React.useMemo(() => {
    const staticOptions = allDivindadeNames
      .filter((dv) => {
        if (selectedOptions.classe) {
          const classe = CLASSES.find((c) => c.name === selectedOptions.classe);
          if (classe) return classe?.faithProbability?.[dv] !== 0;
          return true;
        }
        return true;
      })
      .map((sdv) => ({
        value: sdv as string,
        label: divindadeDisplayNames[sdv],
      }));
    // Divindades de suplementos ativos (deuses menores, homebrew) — `value` é o
    // nome, pois não existe chave correspondente no enum estático.
    const supplementOptions = dataRegistry
      .getSupplementDeities(userSupplements)
      .map((d) => ({
        value: d.name,
        label: d.name,
        statusDivino: d.statusDivino,
      }));
    return [...staticOptions.sort(byLabel), ...supplementOptions.sort(byLabel)];
  }, [selectedOptions.classe, CLASSES, userSupplements]);

  const formThemeColors = isDarkMode
    ? getSelectTheme('dark')
    : getSelectTheme('default');

  // Shared styles for react-select to fix z-index issues
  const selectStyles: Partial<StylesConfig<SelectedOption, false>> = {
    container: (provided) => ({
      ...provided,
      width: '100%',
    }),
    control: (provided) => ({
      ...provided,
      minHeight: isMobile ? '44px' : '38px',
      fontSize: isMobile ? '16px' : '14px',
    }),
    option: (provided, state) => ({
      ...provided,
      fontSize: isMobile ? '16px' : '14px',
      padding: isMobile ? '12px' : '8px 12px',
      color: isDarkMode ? '#FAFAFA' : '#333333',
      backgroundColor: state.isSelected
        ? isDarkMode
          ? '#d13235'
          : '#deebff'
        : state.isFocused
        ? isDarkMode
          ? '#363636'
          : '#f2f2f2'
        : isDarkMode
        ? '#3D3D3D'
        : '#ffffff',
      ':active': {
        backgroundColor: isDarkMode ? '#d13235' : '#b2d4ff',
      },
    }),
    menu: (provided) => ({
      ...provided,
      zIndex: 9999,
      backgroundColor: isDarkMode ? '#3D3D3D' : '#ffffff',
    }),
    menuPortal: (provided) => ({
      ...provided,
      zIndex: 9999,
    }),
    singleValue: (provided) => ({
      ...provided,
      color: isDarkMode ? '#FAFAFA' : '#333333',
    }),
    input: (provided) => ({
      ...provided,
      color: isDarkMode ? '#FAFAFA' : '#333333',
    }),
  };

  const fmtGroupLabel: formatGroupLabel = (data) => (
    <div>
      <span>{data.label}</span>
    </div>
  );

  // Bloqueia a renderização se a ficha depende de homebrews que não estão
  // ativos (ex.: foram desativados para liberar slot). Essencial para os
  // limites de ativação — a ficha não deve carregar com conteúdo ausente.
  const missingRuntime = randomSheet
    ? getMissingRuntimeSupplements(randomSheet)
    : [];

  const renderSheetBody = () => {
    if (!randomSheet) return null;
    if (missingRuntime.length > 0) {
      return <SheetUnavailable count={missingRuntime.length} />;
    }
    if (simpleSheet) return <SimpleResult sheet={randomSheet} />;
    return (
      <Result
        sheet={randomSheet}
        isDarkMode={isDarkMode}
        onSheetUpdate={handleSheetUpdate}
        allowBuildFromSheet
      />
    );
  };

  const sheetComponent = randomSheet && renderSheetBody();

  const preparePrint = async () => {
    if (!randomSheet) return;
    setLoadingPDF(true);
    try {
      const pdfBytes = await preparePDF(randomSheet);

      // Allow user to download the modified PDF
      const blob = new Blob([new Uint8Array(pdfBytes)], {
        type: 'application/pdf',
      });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `Ficha de ${randomSheet.nome}.pdf`;
      link.click();
      URL.revokeObjectURL(link.href);

      // Show support snackbar for non-supporters (once per session)
      if (!isSupporter && !sessionStorage.getItem('fdnPdfSupportShown')) {
        setShowSupportSnackbar(true);
        sessionStorage.setItem('fdnPdfSupportShown', 'true');
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Erro ao gerar PDF:', error);
      showAlert('Erro ao gerar PDF.', 'Erro');
    } finally {
      setLoadingPDF(false);
    }
  };

  const exportFoundry = () => {
    if (!randomSheet) return;
    setLoadingFoundry(true);
    try {
      const foundryJSON = convertToFoundry(randomSheet);
      downloadFoundryJSON(foundryJSON, randomSheet.nome);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Erro ao exportar para Foundry:', error);
      showAlert('Erro ao exportar para o Foundry.', 'Erro');
    } finally {
      setLoadingFoundry(false);
    }
  };

  // Handle navigation blocking with custom dialog
  const handleNavigationAttempt = React.useCallback(
    (location: Location) => {
      // Check ref first for immediate bypass
      if (allowNavigationRef.current) {
        return true;
      }

      // Mesmo caminho não é sair da ficha: telas sobrepostas (ex.: o diário)
      // empilham uma entrada no histórico com a mesma URL para o "voltar"
      // fechá-las. Bloquear esse POP abriria o aviso e o history ainda
      // reempilharia a entrada.
      if (location.pathname === currentPathnameRef.current) {
        return true;
      }

      if (randomSheet && !sheetSavedToCloud && !showHistoric) {
        setShowUnsavedDialog(true);
        setPendingNavigation(location);
        return false; // Block navigation
      }
      return true; // Allow navigation
    },
    [randomSheet, sheetSavedToCloud, showHistoric]
  );

  const handleCancelNavigation = () => {
    setShowUnsavedDialog(false);
    setPendingNavigation(null);
  };

  const handleConfirmNavigation = () => {
    setShowUnsavedDialog(false);
    if (pendingNavigation) {
      // Set ref to true for immediate bypass of navigation blocking
      allowNavigationRef.current = true;
      // Navigate immediately
      history.push(pendingNavigation);
      setPendingNavigation(null);
      // Reset ref after navigation
      setTimeout(() => {
        allowNavigationRef.current = false;
      }, 100);
    }
  };

  // Golem Desperto modal handlers
  const handleGolemDespertoConfirm = (
    chassisId: string,
    energySourceId: string,
    sizeId: string
  ) => {
    // Pre-wizard flow: store customization and open wizard
    if (pendingWizardAfterCustomization) {
      setRaceCustomization((prev) => ({
        ...prev,
        golemChassis: chassisId,
        golemEnergySource: energySourceId,
        golemSize: sizeId,
      }));
      setShowGolemDespertoModal(false);
      setPendingWizardAfterCustomization(false);
      setWizardModalOpen(true);
      return;
    }

    // Post-random flow: apply customization to pending sheet
    if (!pendingGolemDespertoSheet) return;

    // Get base race and apply customization
    const baseRace = RACAS.find((r) => r.name === 'Golem Desperto');
    if (!baseRace) return;

    const customizedRace = applyGolemDespertoCustomization(
      baseRace,
      chassisId,
      energySourceId,
      sizeId
    );

    const finalSheet = applyRaceCustomizationToSheet(
      pendingGolemDespertoSheet,
      customizedRace,
      {
        raceChassis: chassisId,
        raceEnergySource: energySourceId,
        raceSizeCategory: sizeId,
      }
    );

    // Save to historic
    saveSheetOnHistoric(finalSheet, isAuthenticated, sheets.length, () =>
      showAlert(
        `Você atingiu o limite máximo de ${MAX_CHARACTERS_LIMIT} personagens no histórico local. Remova uma ficha para salvar uma nova.`,
        'Limite Atingido'
      )
    );

    setRandomSheet(finalSheet);
    setSheetSavedToCloud(false);
    setCloudSheetId(null);
    setShowGolemDespertoModal(false);
    setPendingGolemDespertoSheet(null);
  };

  const handleGolemDespertoCancel = () => {
    setShowGolemDespertoModal(false);
    setPendingGolemDespertoSheet(null);
    setPendingWizardAfterCustomization(false);
  };

  // Duende modal handlers
  const handleDuendeConfirm = (
    natureId: string,
    sizeId: string,
    bonusAttributes: Atributo[],
    presenteIds: string[],
    tabuSkill: Skill
  ) => {
    // Pre-wizard flow: store customization and open wizard
    if (pendingWizardAfterCustomization) {
      setRaceCustomization((prev) => ({
        ...prev,
        duendeNature: natureId,
        duendeSize: sizeId,
        duendeBonusAttributes: bonusAttributes,
        duendePresentes: presenteIds,
        duendeTabuSkill: tabuSkill,
      }));
      setShowDuendeModal(false);
      setPendingWizardAfterCustomization(false);
      setWizardModalOpen(true);
      return;
    }

    // Post-random flow: apply customization to pending sheet
    if (!pendingDuendeSheet) return;

    // Get base race and apply customization
    const baseRace = RACAS.find((r) => r.name === 'Duende');
    if (!baseRace) return;

    const customizedRace = applyDuendeCustomization(
      baseRace,
      natureId,
      sizeId,
      bonusAttributes,
      presenteIds,
      tabuSkill
    );

    const finalSheet = applyRaceCustomizationToSheet(
      pendingDuendeSheet,
      customizedRace,
      {
        raceSizeCategory: sizeId,
        duendeNature: natureId,
        duendePresentes: presenteIds,
        duendeTabuSkill: tabuSkill,
      }
    );

    // Save to historic
    saveSheetOnHistoric(finalSheet, isAuthenticated, sheets.length, () =>
      showAlert(
        `Você atingiu o limite máximo de ${MAX_CHARACTERS_LIMIT} personagens no histórico local. Remova uma ficha para salvar uma nova.`,
        'Limite Atingido'
      )
    );

    setRandomSheet(finalSheet);
    setSheetSavedToCloud(false);
    setCloudSheetId(null);
    setShowDuendeModal(false);
    setPendingDuendeSheet(null);
  };

  const handleDuendeCancel = () => {
    setShowDuendeModal(false);
    setPendingDuendeSheet(null);
    setPendingWizardAfterCustomization(false);
  };

  // Moreau modal handlers
  const handleMoreauConfirm = (
    heritageName: string,
    bonusAttributes: Atributo[],
    sapienciaSpell?: string
  ) => {
    // Pre-wizard flow: store customization and open wizard
    if (pendingWizardAfterCustomization) {
      setRaceCustomization((prev) => ({
        ...prev,
        moreauHeritage: heritageName,
        moreauBonusAttributes: bonusAttributes,
      }));
      setShowMoreauModal(false);
      setPendingWizardAfterCustomization(false);
      setWizardModalOpen(true);
      return;
    }

    // Post-random flow: apply customization to pending sheet
    if (!pendingMoreauSheet) return;

    // Get base race and apply customization
    const baseRace = RACAS.find((r) => r.name === 'Moreau');
    if (!baseRace) return;

    const customizedRace = applyMoreauCustomization(
      baseRace,
      heritageName as import('../../data/systems/tormenta20/ameacas-de-arton/races/moreau-heritages').MoreauHeritageName,
      bonusAttributes
    );

    // Drop the previously chosen Sapiência spell if heritage is Coruja and the
    // user picked a different one (or moved away from Coruja entirely).
    const previousSapienciaSpell = pendingMoreauSheet.moreauSapienciaSpell;
    const nextSapienciaSpell =
      heritageName === 'Coruja' ? sapienciaSpell : undefined;
    const spellsAfterReplacement =
      previousSapienciaSpell && previousSapienciaSpell !== nextSapienciaSpell
        ? pendingMoreauSheet.spells.filter(
            (s) => s.nome !== previousSapienciaSpell
          )
        : pendingMoreauSheet.spells;

    const sheetWithAdjustedSpells: CharacterSheet = {
      ...pendingMoreauSheet,
      moreauSapienciaSpell: nextSapienciaSpell,
      spells: spellsAfterReplacement,
    };

    const finalSheet = applyRaceCustomizationToSheet(
      sheetWithAdjustedSpells,
      customizedRace,
      {
        raceHeritage: heritageName,
        raceAttributeChoices: bonusAttributes,
      }
    );

    // Save to historic
    saveSheetOnHistoric(finalSheet, isAuthenticated, sheets.length, () =>
      showAlert(
        `Você atingiu o limite máximo de ${MAX_CHARACTERS_LIMIT} personagens no histórico local. Remova uma ficha para salvar uma nova.`,
        'Limite Atingido'
      )
    );

    setRandomSheet(finalSheet);
    setSheetSavedToCloud(false);
    setCloudSheetId(null);
    setShowMoreauModal(false);
    setPendingMoreauSheet(null);
  };

  const handleMoreauCancel = () => {
    setShowMoreauModal(false);
    setPendingMoreauSheet(null);
    setPendingWizardAfterCustomization(false);
  };

  return (
    <>
      <AlertDialog />
      <Prompt
        when={randomSheet !== undefined && !sheetSavedToCloud && !showHistoric}
        message={handleNavigationAttempt as any}
      />

      {/* Unsaved Changes Dialog */}
      <Dialog open={showUnsavedDialog} maxWidth='sm' fullWidth>
        <DialogTitle>Ficha Não Salva</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Você tem uma ficha não salva na nuvem. Se você sair agora, ela
            ficará salva apenas localmente no seu navegador. Deseja continuar?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelNavigation} variant='outlined'>
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmNavigation}
            variant='contained'
            color='warning'
          >
            Sair Sem Salvar
          </Button>
        </DialogActions>
      </Dialog>

      {/* Cloud Save Notice Dialog (for non-authenticated users) */}
      <Dialog open={showCloudSaveNotice} maxWidth='sm' fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <CloudIcon color='primary' />
          Salve suas fichas na nuvem!
        </DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ mb: 2 }}>
            Criando uma conta gratuita, você pode salvar suas fichas na nuvem e
            acessá-las de qualquer dispositivo. Suas fichas ficam sincronizadas
            e seguras!
          </DialogContentText>
          <DialogContentText>
            Sem uma conta, suas fichas serão salvas apenas localmente no
            navegador e podem ser perdidas se você limpar os dados do navegador.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={handleCloudNoticeContinue} variant='outlined'>
            Continuar sem conta
          </Button>
          <Button
            onClick={handleCloudNoticeCreateAccount}
            variant='contained'
            color='primary'
          >
            Criar conta gratuita
          </Button>
        </DialogActions>
      </Dialog>

      {/* Golem Desperto Customization Modal */}
      {/* Show when: 1) Post-random flow with pending sheet, or 2) Pre-wizard flow */}
      {(pendingGolemDespertoSheet ||
        (pendingWizardAfterCustomization &&
          selectedOptions.raca === 'Golem Desperto')) && (
        <GolemDespertoCustomizationModal
          open={showGolemDespertoModal}
          initialChassis={pendingGolemDespertoSheet?.raca.chassis || 'ferro'}
          initialEnergySource={
            pendingGolemDespertoSheet?.raca.energySource || 'alquimica'
          }
          initialSize={pendingGolemDespertoSheet?.raca.sizeCategory || 'medio'}
          onConfirm={handleGolemDespertoConfirm}
          onCancel={handleGolemDespertoCancel}
        />
      )}

      {/* Duende Customization Modal */}
      {/* Show when: 1) Post-random flow with pending sheet, or 2) Pre-wizard flow */}
      {(pendingDuendeSheet ||
        (pendingWizardAfterCustomization &&
          selectedOptions.raca === 'Duende')) && (
        <DuendeCustomizationModal
          open={showDuendeModal}
          initialNature={pendingDuendeSheet?.raca.nature || 'animal'}
          initialSize={pendingDuendeSheet?.raca.sizeCategory || 'pequeno'}
          initialBonusAttributes={
            (pendingDuendeSheet?.raceAttributeChoices as Atributo[]) || [
              Atributo.FORCA,
              Atributo.DESTREZA,
            ]
          }
          initialPresentes={pendingDuendeSheet?.raca.presentPowers || []}
          initialTabuSkill={
            pendingDuendeSheet?.raca.tabuSkill || Skill.DIPLOMACIA
          }
          onConfirm={handleDuendeConfirm}
          onCancel={handleDuendeCancel}
        />
      )}

      {/* Moreau Customization Modal */}
      {/* Show when: 1) Post-random flow with pending sheet, or 2) Pre-wizard flow */}
      {(pendingMoreauSheet ||
        (pendingWizardAfterCustomization &&
          selectedOptions.raca === 'Moreau')) && (
        <MoreauCustomizationModal
          open={showMoreauModal}
          initialHeritage={pendingMoreauSheet?.raca.heritage || 'Coruja'}
          initialBonusAttributes={
            (pendingMoreauSheet?.raceAttributeChoices as Atributo[]) || []
          }
          initialSapienciaSpell={pendingMoreauSheet?.moreauSapienciaSpell}
          showSapienciaSelector={!pendingWizardAfterCustomization}
          onConfirm={handleMoreauConfirm}
          onCancel={handleMoreauCancel}
        />
      )}

      {/* Character Creation Wizard Modal */}
      <CharacterCreationWizardModal
        open={wizardModalOpen}
        onClose={() => setWizardModalOpen(false)}
        onConfirm={handleWizardConfirm}
        selectedOptions={selectedOptions}
        raceCustomization={raceCustomization}
      />

      {/* Level Up Wizard Modal */}
      {pendingLevel1Sheet && (
        <LevelUpWizardModal
          open={levelUpWizardModalOpen}
          initialSheet={pendingLevel1Sheet}
          targetLevel={pendingTargetLevel ?? selectedOptions.nivel}
          supplements={
            selectedOptions.supplements || [SupplementId.TORMENTA20_CORE]
          }
          onConfirm={handleLevelUpWizardConfirm}
          onCancel={handleLevelUpWizardCancel}
        />
      )}

      {/* Sheet Limit Dialog */}
      <SheetLimitDialog
        open={showLimitDialog}
        onClose={() => setShowLimitDialog(false)}
        currentCount={totalSheets}
        maxCount={maxSheets}
        tierName={tier === SubscriptionTier.FREE ? 'Gratuito' : tier}
      />

      <div id='main-screen'>
        <Container
          maxWidth='xl'
          sx={{
            px: { xs: 1, sm: 2 },
            position: 'relative',
            zIndex: 1,
          }}
        >
          <Card
            sx={{
              p: { xs: 2, sm: 3 },
              mb: 2,
              overflow: 'visible',
              position: 'relative',
            }}
          >
            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                mb: 3,
              }}
            >
              <Typography
                variant={isSmall ? 'h6' : 'h5'}
                component='h1'
                sx={{ fontWeight: 'bold' }}
              >
                Criar Nova Ficha
              </Typography>
              <Tooltip title='Ver Histórico Local'>
                <IconButton
                  onClick={onClickShowHistoric}
                  size='small'
                  sx={{
                    color: 'text.secondary',
                    '&:hover': {
                      color: 'primary.main',
                    },
                  }}
                >
                  <HistoryIcon />
                </IconButton>
              </Tooltip>
            </Box>

            <ActiveContentBar
              userSupplements={userSupplements}
              isAuthenticated={isAuthenticated}
              onConfigureSupplements={handleConfigureSupplements}
            />

            <CharacterCreationLayout
              mode={creationMode}
              onModeChange={handleCreationModeChange}
              randomFormContent={
                <RandomSheetForm
                  isDarkMode={isDarkMode}
                  selectedOptions={selectedOptions}
                  onSelectedOptionsChange={setSelectedOptions}
                  onGenerate={onClickGenerate}
                  userSupplements={userSupplements}
                />
              }
              manualFormContent={
                <NewSheetForm
                  isDarkMode={isDarkMode}
                  selectedOptions={selectedOptions}
                  onSelectedOptionsChange={setSelectedOptions}
                  onCreateSheet={onClickGenerateEmptySheet}
                  userSupplements={userSupplements}
                />
              }
            />
          </Card>

          {randomSheet && (
            // Âncora da ficha importada: a barra de salvar fica à vista.
            <Card
              ref={sheetAnchorRef}
              sx={{ p: 2, mb: 2, scrollMarginTop: 16 }}
            >
              {targetFolder && !cloudSheetId && (
                <Chip
                  icon={<FolderIcon />}
                  label={`Salvando em: ${targetFolder.folderName}`}
                  size='small'
                  sx={{ mb: 1 }}
                />
              )}
              <Stack
                spacing={1}
                direction={isMobile ? 'column' : 'row'}
                sx={{
                  '& button': {
                    minHeight: isMobile ? '44px' : 'auto',
                    fontSize: isMobile ? '16px' : '14px',
                  },
                }}
              >
                {/* Save to Cloud Button */}
                <Button
                  variant='contained'
                  color={sheetSavedToCloud ? 'success' : 'warning'}
                  onClick={handleSaveToCloud}
                  fullWidth={isMobile}
                  disabled={loadingSaveToCloud || sheetSavedToCloud}
                  sx={{
                    justifyContent: 'flex-start',
                    fontWeight: sheetSavedToCloud ? 'normal' : 'bold',
                  }}
                  startIcon={
                    loadingSaveToCloud ? (
                      <CircularProgress size={20} />
                    ) : sheetSavedToCloud ? (
                      <CheckCircleIcon />
                    ) : (
                      <WarningIcon />
                    )
                  }
                >
                  {loadingSaveToCloud
                    ? 'Salvando...'
                    : sheetSavedToCloud
                    ? 'Salvo na Nuvem'
                    : 'Não Salvo - Clique para Salvar'}
                </Button>

                {/* PDF Export Button */}
                <Button
                  variant='outlined'
                  onClick={preparePrint}
                  fullWidth={isMobile}
                  disabled={loadingPDF}
                  sx={{ justifyContent: 'flex-start' }}
                  startIcon={
                    loadingPDF ? <CircularProgress size={20} /> : <PdfIcon />
                  }
                >
                  {loadingPDF ? 'Gerando PDF...' : 'Gerar PDF da Ficha'}
                </Button>

                {/* Foundry Export Button */}
                <Button
                  variant='outlined'
                  onClick={exportFoundry}
                  fullWidth={isMobile}
                  disabled={loadingFoundry}
                  title={`Compatível com o sistema Tormenta20 v${FOUNDRY_SYSTEM_VERSION} (Foundry v${FOUNDRY_CORE_VERSION})`}
                  sx={{ justifyContent: 'flex-start' }}
                  startIcon={
                    loadingFoundry ? (
                      <CircularProgress size={20} />
                    ) : (
                      <ExtensionIcon />
                    )
                  }
                >
                  {loadingFoundry ? 'Exportando...' : 'Exportar para Foundry'}
                </Button>

                {/* View Mode Toggle */}
                <Button
                  variant='outlined'
                  onClick={() => setSimpleSheet(!simpleSheet)}
                  fullWidth={isMobile}
                  sx={{ justifyContent: 'flex-start' }}
                  startIcon={simpleSheet ? <ArticleIcon /> : <SubjectIcon />}
                >
                  {simpleSheet
                    ? 'Ver ficha completa'
                    : 'Ver ficha simplificada'}
                </Button>
              </Stack>
            </Card>
          )}

          {showHistoric && (
            <Historic
              isDarkTheme={isDarkMode}
              onClickSeeSheet={onClickSeeSheet}
            />
          )}
        </Container>

        {randomSheet && !showHistoric && sheetComponent}
      </div>

      {/* Support Snackbar - shown after PDF download for non-supporters */}
      <Snackbar
        open={showSupportSnackbar}
        autoHideDuration={8000}
        onClose={() => setShowSupportSnackbar(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setShowSupportSnackbar(false)}
          severity='info'
          icon={<FavoriteIcon />}
          sx={{
            '& .MuiAlert-icon': { color: '#FFA500' },
          }}
        >
          Ficou legal? Apoie o Fichas de Nimb!{' '}
          <Link href='/apoiar' sx={{ fontWeight: 'bold', color: '#FFA500' }}>
            Apoiar
          </Link>
        </Alert>
      </Snackbar>

      {/* Support Nudge Dialog - shown every 5 sheets for non-supporters */}
      <Dialog
        open={showSupportNudge}
        onClose={() => setShowSupportNudge(false)}
        maxWidth='xs'
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <FavoriteIcon sx={{ color: '#FFA500' }} />
          Apoie o Fichas de Nimb
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            Você já gerou {sheetGenCount} fichas com o Fichas de Nimb! Se o
            projeto tem sido útil para você, considere nos apoiar para ajudar a
            mantê-lo gratuito e em constante evolução.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setShowSupportNudge(false)} color='inherit'>
            Agora não
          </Button>
          <Button
            onClick={() => {
              setShowSupportNudge(false);
              history.push('/apoiar');
            }}
            variant='contained'
            startIcon={<FavoriteIcon />}
            sx={{
              background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)',
              color: '#000',
              '&:hover': {
                background: 'linear-gradient(135deg, #FFA500 0%, #FF8C00 100%)',
              },
            }}
          >
            Apoiar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default MainScreen;
