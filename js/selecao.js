import { estado } from "./estado.js";
import { celulasMontarChave } from "./celulas.js";

export const selecaoEventoMudou = "selecaomudou";

export function selecaoCriar(nivelY, celulas, idsFormas) {
    if (celulas.length === 0) {
        return;
    }

    const chaves = new Set();
    let minimoX = Infinity;
    let maximoX = -Infinity;
    let minimoZ = Infinity;
    let maximoZ = -Infinity;

    for (const celula of celulas) {
        chaves.add(celulasMontarChave(celula.celulaX, celula.celulaZ));

        minimoX = Math.min(minimoX, celula.celulaX);
        maximoX = Math.max(maximoX, celula.celulaX);
        minimoZ = Math.min(minimoZ, celula.celulaZ);
        maximoZ = Math.max(maximoZ, celula.celulaZ);
    }

    estado.previaSelecao = {
        nivelY: nivelY,
        celulas: celulas,
        chaves: chaves,
        idsFormas: new Set(idsFormas),
        limites: { minimoX: minimoX, maximoX: maximoX, minimoZ: minimoZ, maximoZ: maximoZ },
        deslocamentoX: 0,
        deslocamentoZ: 0
    };

    estado.previaForma = null;

    document.dispatchEvent(new Event(selecaoEventoMudou));
}

export function selecaoDescartar() {
    const havia = estado.previaSelecao !== null;

    estado.previaSelecao = null;
    estado.areaSelecao = null;

    if (havia) {
        document.dispatchEvent(new Event(selecaoEventoMudou));
    }
}