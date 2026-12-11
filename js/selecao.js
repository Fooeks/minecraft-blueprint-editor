import { estado } from "./estado.js";
import { celulasMontarChave, celulasPercorrer, celulasBloqueada, celulasObter } from "./celulas.js";
import { geometriaRasterizar } from "./geometria.js";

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

    for (const idForma of idsFormas) {
        const forma = estado.formas.get(idForma);

        if (forma === undefined) {
            continue;
        }

        minimoX = Math.min(minimoX, forma.posicaoX);
        maximoX = Math.max(maximoX, forma.posicaoX + forma.dimensaoX - 1);
        minimoZ = Math.min(minimoZ, forma.posicaoZ);
        maximoZ = Math.max(maximoZ, forma.posicaoZ + forma.dimensaoZ - 1);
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

function selecaoExpandirFormas(nivelY, idsFormas) {
    const resultado = [];

    for (const idForma of idsFormas) {
        const forma = estado.formas.get(idForma);

        if (forma === undefined) {
            continue;
        }

        for (const posicao of geometriaRasterizar(forma)) {
            const pilha = celulasObter(nivelY, posicao.celulaX, posicao.celulaZ);
            const celula = pilha.find(candidata => candidata.idForma === idForma);

            if (celula === undefined) {
                continue;
            }

            resultado.push({ celulaX: posicao.celulaX, celulaZ: posicao.celulaZ, cor: celula.cor, idForma: idForma });
        }
    }

    return resultado;
}

export function selecaoCapturar(nivelY, limites) {
    const soltas = [];
    const idsFormas = new Set();

    celulasPercorrer(nivelY, limites, (celulaX, celulaZ, pilha) => {
        const topo = pilha[0];

        if (celulasBloqueada(topo)) {
            return;
        }

        if (topo.idForma === null) {
            soltas.push({ celulaX: celulaX, celulaZ: celulaZ, cor: topo.cor, idForma: null });
        } else {
            idsFormas.add(topo.idForma);
        }
    });

    const celulasDasFormas = selecaoExpandirFormas(nivelY, idsFormas);

    return { celulas: soltas.concat(celulasDasFormas), idsFormas: idsFormas };
}