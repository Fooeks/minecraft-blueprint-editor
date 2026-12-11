import { estado } from "../estado.js";
import { selecaoCriar, selecaoDescartar, selecaoCapturar } from "../selecao.js";
import { celulasObter, celulasBloqueada } from "../celulas.js";
import { geometriaDentro } from "../geometria.js";
import { pedirRedesenho, pixelParaCelulaX, pixelParaCelulaZ, verificarPosicaoCelula } from "../grid.js";
import { janelaAberta, campoDeTexto } from "./ativa.js";
import { formaEventoSelecionar } from "../forma.js";

const multiplaGrid = document.getElementById("grid-desenho");

let multiplaArrasto = null;

function multiplaCelulaLimitada(evento) {
    const celulaX = Math.floor(pixelParaCelulaX(evento.offsetX));
    const celulaZ = Math.floor(pixelParaCelulaZ(evento.offsetY));
    const ultimaCelulaX = estado.projetoAberto.dimensaoX - 1;
    const ultimaCelulaZ = estado.projetoAberto.dimensaoZ - 1;

    return {
        celulaX: Math.max(0, Math.min(celulaX, ultimaCelulaX)),
        celulaZ: Math.max(0, Math.min(celulaZ, ultimaCelulaZ))
    };
}

function multiplaArrastoIniciar(evento, celulaX, celulaZ) {
    multiplaArrasto = {
        celulaX: celulaX,
        celulaZ: celulaZ
    };

    estado.areaSelecao = {
        celulaX1: celulaX,
        celulaZ1: celulaZ,
        celulaX2: celulaX,
        celulaZ2: celulaZ
    };

    multiplaGrid.setPointerCapture(evento.pointerId);
}

function multiplaPonteiroBaixo(evento) {
    if (estado.projetoAberto === null) {
        return;
    }

    if (evento.button !== 0 || estado.ferramenta !== "selecao") {
        return;
    }

    const celulaX = Math.floor(pixelParaCelulaX(evento.offsetX));
    const celulaZ = Math.floor(pixelParaCelulaZ(evento.offsetY));

    if (estado.previaForma !== null && geometriaDentro(estado.previaForma.forma, celulaX, celulaZ)) {
        return;
    }

    if (!verificarPosicaoCelula(celulaX, celulaZ)) {
        selecaoDescartar();
        pedirRedesenho();
        return;
    }

    const pilha = celulasObter(estado.camadaAtiva, celulaX, celulaZ);
    const topo = pilha.length > 0 ? pilha[0] : null;

    if (topo !== null && topo.idForma !== null && !celulasBloqueada(topo)) {
        selecaoDescartar();
        pedirRedesenho();
        return;
    }

    if (topo !== null && topo.idForma === null) {
        selecaoCriar(estado.camadaAtiva, [{ celulaX: celulaX, celulaZ: celulaZ, cor: topo.cor, idForma: null }], []);
        pedirRedesenho();
        return;
    }

    selecaoDescartar();
    multiplaArrastoIniciar(evento, celulaX, celulaZ);
    pedirRedesenho();
}

function multiplaPonteiroMover(evento) {
    if (multiplaArrasto === null) {
        return;
    }

    if (estado.projetoAberto === null || estado.ferramenta !== "selecao" || estado.areaSelecao === null) {
        return;
    }

    const fim = multiplaCelulaLimitada(evento);

    if (fim.celulaX === estado.areaSelecao.celulaX2 && fim.celulaZ === estado.areaSelecao.celulaZ2) {
        return;
    }

    estado.areaSelecao = {
        ...estado.areaSelecao,
        celulaX2: fim.celulaX,
        celulaZ2: fim.celulaZ
    };

    pedirRedesenho();
}

function multiplaLimitesDaArea(area) {
    return {
        primeiraCelulaX: Math.min(area.celulaX1, area.celulaX2),
        ultimaCelulaX: Math.max(area.celulaX1, area.celulaX2) + 1,
        primeiraCelulaZ: Math.min(area.celulaZ1, area.celulaZ2),
        ultimaCelulaZ: Math.max(area.celulaZ1, area.celulaZ2) + 1
    };
}

function multiplaPonteiroSoltar() {
    if (multiplaArrasto === null) {
        return;
    }

    const area = estado.areaSelecao;

    multiplaArrasto = null;
    estado.areaSelecao = null;

    if (estado.projetoAberto === null || estado.ferramenta !== "selecao" || area === null) {
        pedirRedesenho();
        return;
    }

    const limites = multiplaLimitesDaArea(area);
    const captura = selecaoCapturar(estado.camadaAtiva, limites);

    if (captura.celulas.length === 0) {
        selecaoDescartar();
        pedirRedesenho();
        return;
    }

    const soltas = captura.celulas.some(celula => celula.idForma === null);

    if (captura.idsFormas.size === 1 && !soltas) {
        const [idForma] = captura.idsFormas;

        document.dispatchEvent(new CustomEvent(formaEventoSelecionar, { detail: { idForma: idForma } }));
        pedirRedesenho();
        return;
    }

    selecaoCriar(estado.camadaAtiva, captura.celulas, captura.idsFormas);
    pedirRedesenho();
}

function multiplaTeclado(evento) {
    if (estado.projetoAberto === null || estado.previaSelecao === null) {
        return;
    }

    if (evento.ctrlKey || evento.altKey || evento.metaKey || evento.shiftKey) {
        return;
    }

    if (evento.repeat || janelaAberta() || campoDeTexto(evento.target)) {
        return;
    }

    if (evento.key !== "Escape") {
        return;
    }

    selecaoDescartar();
    pedirRedesenho();
}

export function multiplaIniciar() {
    multiplaGrid.addEventListener("pointerdown", multiplaPonteiroBaixo);
    multiplaGrid.addEventListener("pointermove", multiplaPonteiroMover);
    multiplaGrid.addEventListener("pointerup", multiplaPonteiroSoltar);
    multiplaGrid.addEventListener("pointercancel", multiplaPonteiroSoltar);
    document.addEventListener("keydown", multiplaTeclado);
}