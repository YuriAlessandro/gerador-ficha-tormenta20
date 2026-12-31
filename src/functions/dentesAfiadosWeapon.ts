import { v4 as uuid } from 'uuid';
import CharacterSheet from '../interfaces/CharacterSheet';
import Equipment from '../interfaces/Equipment';
import {
  DENTES_AFIADOS_WEAPON,
  dentesAfiadosMordida,
} from '../data/systems/tormenta20/powers/dentesAfiados';

const POWER_NAME = 'Dentes Afiados';
const LEGACY_NAME = 'Mordida';

const grantedMordidas = (entry: {
  changes: CharacterSheet['sheetActionHistory'][number]['changes'];
}): Equipment[] =>
  entry.changes.flatMap((change) =>
    change.type === 'EquipmentAdded'
      ? ((change.equipment.Arma ?? []) as Equipment[]).filter(
          (weapon) => weapon?.nome === LEGACY_NAME
        )
      : []
  );

/**
 * A mordida de Dentes Afiados se chamava "Mordida", como a das raças, e a
 * mochila funde armas de mesmo nome: quem tinha as duas ficava só com a
 * última. Dá o nome novo à arma já salva e devolve a que faltar.
 *
 * O dano da mochila já vem com bônus e passo de tamanho, então quem diz de
 * quem é a arma é o histórico; com duas fontes, desempata o dado-base. Depois
 * da primeira passada o histórico já tem o nome novo, e nada mais acontece.
 *
 * Muta a ficha recebida (parte do `normalizeSheet`).
 */
export function renameDentesAfiadosWeapon(sheet: CharacterSheet): void {
  const history = sheet.sheetActionHistory ?? [];
  const own = history.filter(
    (entry) =>
      entry.powerName === POWER_NAME && grantedMordidas(entry).length > 0
  );
  if (own.length === 0) return;

  const racial = history
    .filter((entry) => !own.includes(entry))
    .flatMap(grantedMordidas)[0];

  let isOnlySource = !racial;
  const weapons = sheet.bag?.equipments?.Arma;
  if (Array.isArray(weapons)) {
    const inBag = weapons.find((w) => w?.nome === LEGACY_NAME);
    if (inBag) {
      const base = (inBag.baseDano ?? inBag.dano ?? '').split('+')[0];
      // Nem toda mordida de raça está no histórico (a escolhida numa opção de
      // raça homebrew não entra). Dado diferente de 1d4, sem edição do jogador,
      // é de outra fonte.
      const belongsToOther = racial
        ? base === racial.dano
        : base !== dentesAfiadosMordida.dano && !inBag.hasManualEdits;
      if (belongsToOther) isOnlySource = false;
      else inBag.nome = DENTES_AFIADOS_WEAPON;

      // Com duas fontes, a que a mochila tinha engolido volta com id próprio.
      const swallowed = belongsToOther ? dentesAfiadosMordida : racial;
      if (swallowed) {
        weapons.push({ ...swallowed, id: uuid() });
        // Ficha já restaurada: a mochila mantém a ordem de exibição à parte.
        if (typeof sheet.bag.setEquipments === 'function')
          sheet.bag.setEquipments(sheet.bag.equipments);
      }
    }
  }

  own.flatMap(grantedMordidas).forEach((weapon) => {
    // eslint-disable-next-line no-param-reassign
    weapon.nome = DENTES_AFIADOS_WEAPON;
  });

  // Arma escolhida em Foco em Arma e afins: sem a mordida da raça, a escolha
  // era esta. Com as duas, "Mordida" continua sendo a da raça.
  if (isOnlySource) {
    history.forEach((entry) =>
      entry.changes.forEach((change) => {
        if (
          change.type === 'WeaponSpecializationSelected' &&
          change.weaponName === LEGACY_NAME
        ) {
          // eslint-disable-next-line no-param-reassign
          change.weaponName = DENTES_AFIADOS_WEAPON;
        }
      })
    );
  }
}

export default renameDentesAfiadosWeapon;
