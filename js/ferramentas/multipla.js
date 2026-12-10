import { estado } from "../estado.js";
import { selecaoCriar, selecaoDescartar } from "../selecao.js";
import { celulasObter, celulasBloqueada } from "../celulas.js";
import { geometriaDentro } from "../geometria.js";
import { pedirRedesenho, pixelParaCelulaX, pixelParaCelulaZ, verificarPosicaoCelula } from "../grid.js";
import { janelaAberta, campoDeTexto } from "./ativa.js";

const multiplaGrid = document.getElementById("grid-desenho");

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
    document.addEventListener("keydown", multiplaTeclado);
}