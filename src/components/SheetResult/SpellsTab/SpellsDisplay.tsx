import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import { Alert, Box, Button, Chip, Tooltip, Typography } from '@mui/material';
import { Atributo } from '@/data/systems/tormenta20/atributos';
import { manaExpenseByCircle } from '@/data/systems/tormenta20/magias/generalSpells';
import { useContainerWidth } from '@/hooks/useContainerWidth';
import { useFeatureAccess } from '@/hooks/useFeatureAccess';
import CharacterSheet from '@/interfaces/CharacterSheet';
import {
  resolveSpellCast,
  SpellCastContext,
  SpellCastProfile,
} from '@/functions/spells/modifiers';
import type {
  ActiveEffectUsageOption,
  ActivePowerDefinition,
} from '@/premium/interfaces/ActiveEffect';
import { CharacterAttribute } from '@/interfaces/Character';
import { DiceRoll } from '@/interfaces/DiceRoll';
import {
  CastAugment,
  EngenhocaData,
  Spell,
  spellsCircles,
} from '@/interfaces/Spells';
import {
  buildEngenhocaCastCheck,
  countEngenhocas,
  getEngenhocaActivationBaseDC,
  getEngenhocaLimit,
  getEngenhocaResistDC,
  hasEngenhoqueiro,
  isEngenhocaCircleAboveLimit,
} from '@/functions/spells/engenhoca';
import {
  getSpellTradition,
  matchesTraditionFilter,
} from '@/functions/spells/spellTradition';
import {
  EMPTY_SPELL_FILTERS,
  SpellFilterState,
  applySpellFilters,
  deriveSpellFilterOptions,
  getCircleNumber,
} from '@/components/SpellPicker/spellFilters';
import SpellCastDialog, { SpellCastCheck } from '@/components/SpellCastDialog';
import {
  EMPTY_SX,
  GROUP_COUNT_SX,
  GROUP_HEADER_SX,
  GROUP_TITLE_SX,
} from '../common/listStyles';
import EngenhocaDialog from './EngenhocaDialog';
import { EngenhocaRowInfo } from './SpellDetailBody';
import SpellDetailSheet from './SpellDetailSheet';
import SpellRow from './SpellRow';
import { getSpellActiveEffectDefinition } from './spellActiveEffect';
import SpellsHeaderStats from './SpellsHeaderStats';
import SpellsToolbar, { CircleFilterOption } from './SpellsToolbar';
import { SheetSpellToggles } from './SpellsFilterPopover';
import { CIRCLE_PM_SX } from './spellsTabStyles';

/**
 * Abaixo disso a linha vira botão e o detalhe abre em bottom sheet. Medido no
 * CONTAINER, não no viewport: a aba vive num card de ~60% de largura e ainda é
 * embarcada no iframe do Owlbear, no widget da tela do mestre e no diálogo de
 * ficha do mestre — um `useMediaQuery` responderia a pergunta errada em todos
 * esses casos.
 */
const COMPACT_BREAKPOINT = 560;

/** Abaixo disso a busca atrapalha mais do que ajuda. */
const TOOLBAR_MIN_SPELLS = 8;

const KNOWN_CIRCLES = Object.values(spellsCircles);

/**
 * Só o Mago memoriza, e só as magias dele: a divina de um Clérigo/Mago está
 * sempre à mão. Magia universal ou sem tipo conhecido conta como dele.
 */
const isMemorizable = (spell: Spell): boolean =>
  getSpellTradition(spell.nome) !== 'divine';

const EMPTY_TOGGLES: SheetSpellToggles = {
  onlyWithRolls: false,
  onlyMemorized: false,
};

interface SpellGroup {
  key: string;
  label: string;
  /** `null` no grupo "Outras": círculo desconhecido não tem custo tabelado. */
  circle: spellsCircles | null;
  spells: Spell[];
}

/**
 * Agrupa por círculo na ordem do enum.
 *
 * O layout antigo descartava em silêncio qualquer magia cujo `spellCircle` não
 * fosse um dos cinco valores do enum — magia homebrew com círculo escrito
 * diferente simplesmente sumia da ficha. Aqui elas caem num grupo "Outras".
 */
const groupByCircle = (spells: Spell[]): SpellGroup[] => {
  const groups: SpellGroup[] = [];

  KNOWN_CIRCLES.forEach((circle) => {
    const circleSpells = spells
      .filter((s) => s.spellCircle === circle)
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (circleSpells.length > 0) {
      groups.push({ key: circle, label: circle, circle, spells: circleSpells });
    }
  });

  const orphans = spells
    .filter((s) => !KNOWN_CIRCLES.includes(s.spellCircle))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (orphans.length > 0) {
    groups.push({
      key: '__outras__',
      label: 'Outras',
      circle: null,
      spells: orphans,
    });
  }

  return groups;
};

export interface SpellsDisplayProps {
  spells: Spell[];
  keyAttr: CharacterAttribute | null;
  selectedKeyAttribute: Atributo;
  nivel: number;
  onUpdateRolls?: (spell: Spell, newRolls: DiceRoll[]) => void;
  characterName?: string;
  currentPM?: number;
  maxPM?: number;
  tempPM?: number;
  onSpellCast?: (
    pmSpent: number,
    spell: Spell,
    castLogged?: boolean,
    castAugments?: CastAugment[],
    castContext?: SpellCastContext
  ) => void;
  isMago?: boolean;
  onToggleMemorized?: (spell: Spell) => void;
  /** Marca/desmarca a magia para uma fonte de "escolha N magias". */
  onSpellChoiceToggle?: (key: string, spell: Spell) => void;
  onToggleAlwaysPrepared?: (spell: Spell) => void;
  onKeyAttributeChange?: (newAttr: Atributo) => void;
  bonusSpellDC?: number;
  /**
   * Aviso por círculo quando a divindade limita o alcance do devoto
   * (deus menor). Computado no render pelo pai — nunca persistido.
   */
  getCircleWarning?: (circle: number) => string | null;
  /**
   * Lista DERIVADA (Usurpar): as magias não pertencem à ficha, são todas as do
   * tipo nos círculos acessíveis. Desliga o que só faz sentido para magia
   * conhecida — contadores de memorização do Mago e o aviso de deus menor
   * (o Usurpador não tem devoção).
   */
  derived?: boolean;
  /** Texto de regra exibido acima da lista quando `derived`. */
  derivedNotice?: string | null;
  /**
   * Teste obrigatório antes do lançamento (Usurpar). Repassado ao
   * `SpellCastDialog`, que é quem conhece o custo final em PM.
   */
  castCheck?: SpellCastCheck;
  /**
   * Ficha e callback de ativação. Presentes, a estrelinha da linha vira botão
   * e abre o diálogo de tipos de uso — o mesmo caminho da aba de Poderes.
   */
  sheet?: CharacterSheet;
  onActivateEffect?: (
    definition: ActivePowerDefinition,
    option: ActiveEffectUsageOption
  ) => void;
  /**
   * Grava (ou remove, com `undefined`) a engenhoca de uma magia. Só tem efeito
   * com `sheet` de quem tem o poder Engenhoqueiro.
   */
  onEngenhocaChange?: (
    spell: Spell,
    engenhoca: EngenhocaData | undefined
  ) => void;
  /** Heróis de Arton ativo: o diálogo da engenhoca oferece aparatos. */
  showAparatos?: boolean;
  /**
   * Nome da magia cujo diálogo de engenhoca deve abrir sozinho (acabou de ser
   * adicionada como engenhoca). Consumido uma vez: o pai limpa no callback.
   */
  autoOpenEngenhocaFor?: string | null;
  onAutoOpenEngenhocaHandled?: () => void;
}

const SpellsDisplay: React.FC<SpellsDisplayProps> = ({
  spells,
  keyAttr,
  selectedKeyAttribute,
  nivel,
  onUpdateRolls,
  characterName,
  currentPM,
  maxPM,
  tempPM,
  onSpellCast,
  isMago,
  onToggleMemorized,
  onSpellChoiceToggle,
  onToggleAlwaysPrepared,
  onKeyAttributeChange,
  bonusSpellDC,
  getCircleWarning,
  derived,
  derivedNotice,
  castCheck,
  sheet,
  onActivateEffect,
  onEngenhocaChange,
  showAparatos,
  autoOpenEngenhocaFor,
  onAutoOpenEngenhocaHandled,
}) => {
  const { hasAccess: canUseActiveEffects } = useFeatureAccess('activeEffects');
  const [containerRef, containerWidth] = useContainerWidth<HTMLDivElement>();
  const compact = containerWidth > 0 && containerWidth < COMPACT_BREAKPOINT;

  const [filters, setFilters] = useState<SpellFilterState>(EMPTY_SPELL_FILTERS);
  const [toggles, setToggles] = useState<SheetSpellToggles>(EMPTY_TOGGLES);
  const [detailSpell, setDetailSpell] = useState<Spell | null>(null);
  const [castingSpell, setCastingSpell] = useState<Spell | null>(null);
  const [engenhocaSpell, setEngenhocaSpell] = useState<Spell | null>(null);

  const mod = keyAttr ? keyAttr.value : 0;
  const bonus = bonusSpellDC || 0;
  const resistance = 10 + Math.floor(nivel * 0.5) + mod + bonus;

  // Engenhocas (Inventor com Engenhoqueiro). Lista derivada (Usurpar) nunca.
  const engenhoqueiro = !derived && !!sheet && hasEngenhoqueiro(sheet);
  const canEditEngenhoca = engenhoqueiro && !!onEngenhocaChange;

  const engenhocaInfoByName = useMemo(() => {
    const map = new Map<string, EngenhocaRowInfo>();
    if (!sheet || derived) return map;
    spells.forEach((spell) => {
      if (!spell.engenhoca) return;
      map.set(spell.nome, {
        activationDC: getEngenhocaActivationBaseDC(sheet, spell),
        resistDC: getEngenhocaResistDC(sheet, spell, bonus),
        circleAboveLimit: isEngenhocaCircleAboveLimit(sheet, spell),
      });
    });
    return map;
  }, [sheet, spells, derived, bonus]);

  // Um perfil por magia (motor de modificadores), calculado uma vez para a
  // lista, o detalhe e o diálogo de lançamento.
  const castProfileByName = useMemo(() => {
    const map = new Map<string, SpellCastProfile>();
    spells.forEach((spell) =>
      map.set(spell.nome, resolveSpellCast(sheet, spell))
    );
    return map;
  }, [sheet, spells]);

  /** CD própria da magia — só quando poderes/itens a alteram. */
  const spellDCOf = (spell: Spell): number | undefined => {
    const dcBonus = castProfileByName.get(spell.nome)?.dcBonus ?? 0;
    return dcBonus !== 0 ? resistance + dcBonus : undefined;
  };

  const engenhocaCounter = useMemo(
    () =>
      engenhoqueiro && sheet
        ? { count: countEngenhocas(spells), limit: getEngenhocaLimit(sheet) }
        : undefined,
    [engenhoqueiro, sheet, spells]
  );

  const handleOpenEngenhoca = useCallback((spell: Spell) => {
    setEngenhocaSpell(spell);
  }, []);

  useEffect(() => {
    if (!autoOpenEngenhocaFor) return;
    const target = spells.find((spell) => spell.nome === autoOpenEngenhocaFor);
    // A lista ainda pode não ter recebido a magia nova: espera o próximo render.
    if (!target) return;
    if (canEditEngenhoca) setEngenhocaSpell(target);
    onAutoOpenEngenhocaHandled?.();
  }, [
    autoOpenEngenhocaFor,
    spells,
    canEditEngenhoca,
    onAutoOpenEngenhocaHandled,
  ]);

  const handleRepairEngenhoca = useCallback(
    (spell: Spell) => {
      if (!spell.engenhoca) return;
      const repaired = { ...spell.engenhoca };
      delete repaired.enguicada;
      onEngenhocaChange?.(spell, repaired);
    },
    [onEngenhocaChange]
  );

  /**
   * Falha no teste de ativação da engenhoca em curso. Viaja no PRÓPRIO
   * `onSpellCast` (como `engenhoca.enguicada`), não num save separado: o
   * handler de lançamento grava o PM a partir da ficha que conhece, e um save
   * paralelo da marca seria sobrescrito por ele.
   */
  const engenhocaBrokeRef = useRef(false);

  /** Engenhoca troca o teste do lançamento pelo de Ofício (engenhoqueiro). */
  const castingCheck = useMemo(() => {
    if (!castingSpell?.engenhoca || !sheet || derived) return castCheck;
    return buildEngenhocaCastCheck(sheet, castingSpell, () => {
      engenhocaBrokeRef.current = true;
    });
  }, [castingSpell, sheet, derived, castCheck]);

  const filterOptions = useMemo(
    () => deriveSpellFilterOptions(spells),
    [spells]
  );

  /**
   * O filtro de tipo mora aqui e não no `applySpellFilters`: o tipo não é campo
   * da magia, é resolvido por nome contra o catálogo.
   */
  const applyToggles = useCallback(
    (list: Spell[]) =>
      list.filter((spell) => {
        if (
          !matchesTraditionFilter(
            getSpellTradition(spell.nome),
            filters.spellType
          )
        ) {
          return false;
        }
        if (toggles.onlyWithRolls && !spell.rolls?.length) return false;
        if (
          toggles.onlyMemorized &&
          !spell.memorized &&
          !spell.alwaysPrepared
        ) {
          return false;
        }
        return true;
      }),
    [toggles, filters.spellType]
  );

  /** Só oferece o filtro de tipo quando a ficha mistura tipos. */
  const showTraditionFilter = useMemo(() => {
    const traditions = new Set(
      spells.map((spell) => getSpellTradition(spell.nome))
    );
    traditions.delete(undefined);
    return traditions.size > 1;
  }, [spells]);

  /**
   * Tudo menos o círculo. As contagens dos chips saem daqui e não do resultado
   * final: se saíssem do filtrado, escolher um círculo zeraria a contagem de
   * todos os outros e o jogador perderia a noção do que existe.
   */
  const withoutCircle = useMemo(
    () => applyToggles(applySpellFilters(spells, { ...filters, circles: [] })),
    [spells, filters, applyToggles]
  );

  const visible = useMemo(
    () =>
      filters.circles.length === 0
        ? withoutCircle
        : withoutCircle.filter((s) =>
            filters.circles.includes(getCircleNumber(s.spellCircle))
          ),
    [withoutCircle, filters.circles]
  );

  const circleOptions = useMemo<CircleFilterOption[]>(
    () =>
      filterOptions.circles.map((circle) => ({
        circle,
        label: `${circle}º`,
        count: withoutCircle.filter(
          (s) => getCircleNumber(s.spellCircle) === circle
        ).length,
      })),
    [filterOptions.circles, withoutCircle]
  );

  const groups = useMemo(() => groupByCircle(visible), [visible]);

  const magoCounters = useMemo(() => {
    // Magia derivada não é "conhecida", então não há o que memorizar/preparar.
    if (derived) {
      return {
        memorizedCount: 0,
        memorizedLimit: 0,
        alwaysPreparedCount: 0,
      };
    }
    const ofMago = spells.filter(isMemorizable);
    const preparable = ofMago.filter((s) => !s.alwaysPrepared);
    return {
      memorizedCount: preparable.filter((s) => s.memorized).length,
      memorizedLimit: Math.floor(preparable.length / 2),
      alwaysPreparedCount: ofMago.filter((s) => s.alwaysPrepared).length,
    };
  }, [spells, derived]);

  const activeFilterCount =
    (filters.spellType !== 'all' ? 1 : 0) +
    (filters.schools.length > 0 ? 1 : 0) +
    (filters.executions.length > 0 ? 1 : 0) +
    (toggles.onlyWithRolls ? 1 : 0) +
    (toggles.onlyMemorized ? 1 : 0);

  const handleReset = useCallback(() => {
    setFilters(EMPTY_SPELL_FILTERS);
    setToggles(EMPTY_TOGGLES);
  }, []);

  const handleCast = useCallback(
    (
      pmSpent: number,
      castSpell: Spell,
      castLogged?: boolean,
      castAugments?: CastAugment[],
      castContext?: SpellCastContext
    ) => {
      const broke = engenhocaBrokeRef.current && !!castSpell.engenhoca;
      engenhocaBrokeRef.current = false;
      const reported = broke
        ? {
            ...castSpell,
            engenhoca: { ...castSpell.engenhoca, enguicada: true },
          }
        : castSpell;
      onSpellCast?.(pmSpent, reported, castLogged, castAugments, castContext);
    },
    [onSpellCast]
  );

  const handleOpenCast = useCallback((spell: Spell) => {
    engenhocaBrokeRef.current = false;
    setCastingSpell(spell);
    // Se o detalhe estava aberto no compacto, ele sai da frente do diálogo.
    setDetailSpell(null);
  }, []);

  const isEmpty = spells.length === 0;
  const showToolbar = spells.length >= TOOLBAR_MIN_SPELLS;
  const hasActiveQuery =
    !!filters.search || filters.circles.length > 0 || activeFilterCount > 0;

  return (
    <Box ref={containerRef} sx={{ minWidth: 0 }}>
      {/*
        O cabeçalho vem ANTES do caso vazio de propósito: o atributo-chave e a
        CD de magia são da ficha, não das magias. Sem isso, um conjurador ainda
        sem magias (ou o Usurpador, que nunca aprende nenhuma) não via nem o
        atributo-chave nem a CD.
      */}
      <SpellsHeaderStats
        keyAttr={keyAttr}
        selectedKeyAttribute={selectedKeyAttribute}
        onKeyAttributeChange={onKeyAttributeChange}
        resistance={resistance}
        bonusSpellDC={bonus}
        isMago={isMago}
        memorizedCount={magoCounters.memorizedCount}
        memorizedLimit={magoCounters.memorizedLimit}
        alwaysPreparedCount={magoCounters.alwaysPreparedCount}
        engenhocaCounter={engenhocaCounter}
      />

      {derivedNotice && (
        <Alert severity='info' sx={{ mb: 1.5 }}>
          {derivedNotice}
        </Alert>
      )}

      {isEmpty && <Typography sx={EMPTY_SX}>Não Possui</Typography>}

      {!isEmpty && showToolbar && (
        <SpellsToolbar
          filters={filters}
          onFiltersChange={setFilters}
          toggles={toggles}
          onTogglesChange={setToggles}
          circleOptions={circleOptions}
          schools={filterOptions.schools}
          executions={filterOptions.executions}
          showTraditionFilter={showTraditionFilter}
          isMago={isMago}
          activeFilterCount={activeFilterCount}
          onReset={handleReset}
        />
      )}

      {!isEmpty && groups.length === 0 && (
        <Box sx={EMPTY_SX}>
          <Typography variant='body2' sx={{ mb: 1 }}>
            Nenhuma magia encontrada.
          </Typography>
          {hasActiveQuery && (
            <Button size='small' onClick={handleReset}>
              Limpar filtros
            </Button>
          )}
        </Box>
      )}

      {!isEmpty &&
        groups.map((group) => {
          // Lista derivada não tem devoção, então o aviso de deus menor não se
          // aplica — o limite de círculo já foi cortado na origem.
          const warning =
            group.circle && !derived
              ? getCircleWarning?.(getCircleNumber(group.circle))
              : null;
          return (
            <Box key={group.key}>
              <Box sx={GROUP_HEADER_SX}>
                <Typography variant='subtitle2' sx={GROUP_TITLE_SX}>
                  {group.label}
                  {group.circle && (
                    <Typography component='span' sx={CIRCLE_PM_SX}>
                      {' · '}
                      {manaExpenseByCircle[group.circle]} PM
                    </Typography>
                  )}
                </Typography>
                {warning && (
                  <Tooltip title={warning}>
                    <Chip
                      size='small'
                      color='warning'
                      icon={<WarningAmberIcon />}
                      label='Indisponível'
                    />
                  </Tooltip>
                )}
                <Typography variant='caption' sx={GROUP_COUNT_SX}>
                  {group.spells.length}
                </Typography>
              </Box>
              {group.spells.map((spell) => (
                <SpellRow
                  key={spell.nome}
                  spell={spell}
                  compact={compact}
                  onOpenDetail={() => setDetailSpell(spell)}
                  onOpenCast={() => handleOpenCast(spell)}
                  isMago={isMago && isMemorizable(spell)}
                  onToggleMemorized={onToggleMemorized}
                  onSpellChoiceToggle={
                    derived ? undefined : onSpellChoiceToggle
                  }
                  onToggleAlwaysPrepared={onToggleAlwaysPrepared}
                  activeEffect={
                    canUseActiveEffects
                      ? getSpellActiveEffectDefinition(spell, nivel)
                      : null
                  }
                  sheet={sheet}
                  onActivateEffect={onActivateEffect}
                  engenhocaInfo={engenhocaInfoByName.get(spell.nome)}
                  onOpenEngenhoca={
                    canEditEngenhoca ? handleOpenEngenhoca : undefined
                  }
                  onRepairEngenhoca={
                    canEditEngenhoca ? handleRepairEngenhoca : undefined
                  }
                  tradition={getSpellTradition(spell.nome)}
                  castProfile={castProfileByName.get(spell.nome)}
                  spellDC={spellDCOf(spell)}
                />
              ))}
            </Box>
          );
        })}

      <SpellDetailSheet
        open={!!detailSpell}
        onClose={() => setDetailSpell(null)}
        compact={compact}
        spell={detailSpell}
        onCast={
          detailSpell && !detailSpell.engenhoca?.enguicada
            ? () => handleOpenCast(detailSpell)
            : undefined
        }
        engenhocaInfo={
          detailSpell ? engenhocaInfoByName.get(detailSpell.nome) : undefined
        }
        tradition={
          detailSpell ? getSpellTradition(detailSpell.nome) : undefined
        }
        castProfile={
          detailSpell ? castProfileByName.get(detailSpell.nome) : undefined
        }
        spellDC={detailSpell ? spellDCOf(detailSpell) : undefined}
        onSpellChoiceToggle={
          detailSpell && onSpellChoiceToggle && !derived
            ? (source) => onSpellChoiceToggle(source, detailSpell)
            : undefined
        }
      />

      {engenhocaSpell && sheet && onEngenhocaChange && (
        <EngenhocaDialog
          key={engenhocaSpell.nome}
          open
          onClose={() => setEngenhocaSpell(null)}
          spell={engenhocaSpell}
          sheet={sheet}
          bonusSpellDC={bonus}
          showAparatos={
            !!showAparatos || !!engenhocaSpell.engenhoca?.aparatos?.length
          }
          onSave={(engenhoca) => onEngenhocaChange(engenhocaSpell, engenhoca)}
        />
      )}

      {/*
        UMA instância, não uma por linha como no layout antigo. A `key` por magia
        é obrigatória: o diálogo semeia rolagens e seleções de aprimoramento num
        efeito de abertura, então sem remontar o estado de uma conjuração
        vazaria para a próxima.
      */}
      {castingSpell && (
        <SpellCastDialog
          key={castingSpell.nome}
          open
          onClose={() => setCastingSpell(null)}
          spell={castingSpell}
          currentPM={currentPM ?? 0}
          maxPM={maxPM ?? 0}
          tempPM={tempPM}
          onCast={handleCast}
          onUpdateRolls={onUpdateRolls}
          characterName={characterName}
          castCheck={castingCheck}
          castProfile={castProfileByName.get(castingSpell.nome)}
          resolveProfile={(options) =>
            resolveSpellCast(sheet, castingSpell, options)
          }
          baseSpellDC={resistance}
        />
      )}
    </Box>
  );
};

export default SpellsDisplay;
