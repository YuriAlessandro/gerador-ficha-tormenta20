import { SnackbarOrigin } from 'notistack';

/**
 * Duração do grimório (4s, um pouco menor que os 5s padrão do SnackbarProvider
 * global) e âncora à esquerda: o provider ancora à direita, onde fica o botão
 * flutuante do grimório.
 *
 * Sem `variant` de propósito: o App estende os tipos do notistack com variantes
 * de rolagem, então cada chamada precisa dizer o seu `variant` explicitamente.
 */
export const GRIMOIRE_SNACKBAR: {
  autoHideDuration: number;
  anchorOrigin: SnackbarOrigin;
} = {
  autoHideDuration: 4000,
  anchorOrigin: { vertical: 'bottom', horizontal: 'left' },
};
