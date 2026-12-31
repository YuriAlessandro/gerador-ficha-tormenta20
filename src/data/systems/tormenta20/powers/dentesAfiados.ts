import type Equipment from '../../../../interfaces/Equipment';

/**
 * Nome próprio, e não só "Mordida": a mochila funde armas de mesmo nome, e as
 * raças com mordida (Moreau, Gnoll, Trog) ficariam com uma arma só.
 */
export const DENTES_AFIADOS_WEAPON = 'Mordida (Dentes Afiados)';

/** Tormenta20 p. 137: dano 1d4, crítico x2, corte. */
export const dentesAfiadosMordida: Equipment = {
  group: 'Arma',
  nome: DENTES_AFIADOS_WEAPON,
  dano: '1d4',
  critico: 'x2',
  tipo: 'Corte',
  spaces: 0,
  preco: 0,
  weaponTags: ['natural'],
};
