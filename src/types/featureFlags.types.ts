export interface FeatureFlag {
  enabled: boolean;
  supporterOnly: boolean;
  /**
   * Parâmetro numérico opcional da flag. Hoje só a `limitBoost` usa (guarda o
   * multiplicador dos limites); as demais ignoram.
   */
  value?: number;
}

export interface FeatureFlags {
  multiclass: FeatureFlag;
  conditions: FeatureFlag;
  activeEffects: FeatureFlag;
  bestiary: FeatureFlag;
  partners: FeatureFlag;
  complications: FeatureFlag;
  optionalRules: FeatureFlag;
  distinctions: FeatureFlag;
  spellAreaGuide: FeatureFlag;
  playerScreen: FeatureFlag;
  playerJournal: FeatureFlag;
  portrait: FeatureFlag;
  sheetLayouts: FeatureFlag;
  limitBoost: FeatureFlag;
  challenges: FeatureFlag;
  complexHazards: FeatureFlag;
  guidedTours: FeatureFlag;
  gmCompendium: FeatureFlag;
  itemShops: FeatureFlag;
  buildsV2: FeatureFlag;
  tableLoot: FeatureFlag;
  yearReview: FeatureFlag;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  multiclass: { enabled: true, supporterOnly: true },
  conditions: { enabled: false, supporterOnly: true },
  activeEffects: { enabled: true, supporterOnly: true },
  // Ferramenta de comunidade: kill-switch global apenas (sem trava por
  // apoiador — supporterOnly é ignorado para o bestiário).
  bestiary: { enabled: true, supporterOnly: false },
  // Parceiros: NPCs auxiliares anexados a jogadores na mesa virtual.
  // Default off — admin habilita quando estiver pronto pra rollout.
  partners: { enabled: false, supporterOnly: true },
  // Complicações (regra opcional de Heróis de Arton) na criação de ficha.
  complications: { enabled: true, supporterOnly: true },
  // Demais regras opcionais de Heróis de Arton na criação de ficha: Atributos
  // Variados, Raças Abertas, Devoções Abertas e Idades Variadas. Complicações
  // ficou com flag própria por já estar em produção antes desta.
  optionalRules: { enabled: true, supporterOnly: true },
  // Distinções (Heróis/Deuses de Arton): conquistar uma distinção na ficha.
  // `supporterOnly` trava só a CONQUISTA — quem já tem distinção continua
  // vendo, escolhendo os poderes dela e podendo removê-la.
  distinctions: { enabled: true, supporterOnly: true },
  // Guia de acerto: prévia em grid de batalha da área de efeito das magias.
  spellAreaGuide: { enabled: true, supporterOnly: true },
  // Tela do Jogador: segunda tela pública que o mestre projeta para a mesa.
  playerScreen: { enabled: true, supporterOnly: true },
  // Diário do Jogador: canvas de blocos que substitui as anotações livres da
  // ficha. `supporterOnly` é FALSE de propósito — o diário é de todo mundo, e o
  // corte por apoiador vive nos limites (`maxJournalNodes` e categorias
  // customizadas). Ligar `supporterOnly` aqui trancaria a feature INTEIRA,
  // porque o `useFeatureAccess` é binário. Default desligado até o rollout.
  playerJournal: { enabled: false, supporterOnly: false },
  // Portrait: overlay da ficha para streams (`/portrait/:token`), embutível como
  // Browser Source no OBS. `supporterOnly` trava quem GERA e configura o link;
  // ASSISTIR não passa por esta flag — o OBS não tem sessão, e a rota pública é
  // guardada só pelo token. Default desligado até o rollout.
  portrait: { enabled: false, supporterOnly: true },
  // Layouts customizáveis de ficha: os três modelos, o editor e a galeria.
  // Default off — o admin liga quando o rollout estiver pronto. Desligada, a
  // ficha renderiza no arranjo histórico e o botão nem aparece.
  sheetLayouts: { enabled: false, supporterOnly: true },
  // Boost de limites da meta de 200 apoiadores: multiplica TODOS os limites por
  // nível de apoio (menos suplementos), inclusive os de contas gratuitas.
  // `supporterOnly` é ignorado — vale para todo mundo. Default desligado: o
  // admin liga quando quiser anunciar.
  limitBoost: { enabled: false, supporterOnly: false, value: 1.5 },
  // Desafios da mesa virtual (testes estendidos e armadilhas). `supporterOnly`
  // trava quem PREPARA e CONDUZ (o mestre); jogadores de qualquer plano
  // respondem os pedidos — por isso o lado do jogador olha só `isEnabled`.
  // Default desligado até o rollout.
  challenges: { enabled: false, supporterOnly: true },
  // Perigos complexos (fase 2 dos desafios): o mestre monta trilhas, relógio,
  // efeitos de rodada e ações. Fica por cima de `challenges` (as duas precisam
  // estar ligadas). Default desligado até o rollout.
  complexHazards: { enabled: false, supporterOnly: true },
  // Tours guiados (onboarding in-app). Só kill switch: são gratuitos para todo
  // mundo, então `supporterOnly` fica FALSE (o `useFeatureAccess` é binário).
  // Default desligado até o rollout.
  guidedTours: { enabled: false, supporterOnly: false },
  // Compêndio do Mestre (mesa virtual): notas, imagens e vídeos do mestre em
  // pastas. Grátis com limite de entradas (`maxCompendiumEntries`);
  // `supporterOnly` existe para o admin travar para apoiadores por um tempo.
  // Default desligado até o rollout.
  gmCompendium: { enabled: false, supporterOnly: false },
  // Lojas de itens (mesa virtual): o mestre monta lojas e os jogadores
  // compram com um clique. Grátis com limite de lojas por mesa
  // (`maxShopsPerTable`); `supporterOnly` trava a criação para apoiadores.
  // Comprar é sempre livre. Default desligado até o rollout.
  itemShops: { enabled: false, supporterOnly: false },
  // Builds v2: editor e telas novas das builds. Admin e Dev veem sempre
  // (`useBuildsV2Access`); a flag abre para os demais. Default desligado até o
  // beta (depois, ligada com `supporterOnly` para os apoiadores).
  buildsV2: { enabled: false, supporterOnly: true },
  // Espólio da mesa (mesa virtual): o mestre rola a recompensa no fim do
  // combate, os jogadores escolhem itens e combinam a divisão, e o servidor
  // entrega nas fichas. `supporterOnly` trava quem LANÇA (o mestre); o lado
  // do jogador olha só `isEnabled`. Default desligado até o rollout.
  tableLoot: { enabled: false, supporterOnly: true },
  // Retrospectiva do ano ("Wrapped"). Admins veem SEMPRE (a própria e, pelo
  // perfil, a de qualquer usuário). Ligada = liberada para todos: cada um vê
  // a própria e o banner aparece na home. `supporterOnly` ignorado.
  yearReview: { enabled: false, supporterOnly: false },
};
