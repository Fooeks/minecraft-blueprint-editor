import { estado } from "./estado.js";
import { guardarUltimoProjeto } from "./armazenamento.js";
import { celulasCarregar, celulasDescartar, celulasLimiteCamadaY, celulasPercorrer, celulasMontarChave } from "./celulas.js";
import { abasSincronizar } from "./painel/abas.js";
import { historicoZerar } from "./historico.js";
import { listaSincronizar, listaMarcarSelecionada } from "./painel/lista.js";

const gridGrid = document.getElementById("grid");
const gridMensagemVazio = document.getElementById("mensagem-vazio");
const gridDesenho = document.getElementById("grid-desenho");
const contexto = gridDesenho.getContext("2d");
const camadaYCampo = document.getElementById("campo-camada-y");
const camadaYSlider = document.getElementById("slider-camada-y");
const gridPrevia = document.getElementById("previa-forma");
const gridPropriedadesForma = document.getElementById("propriedades-forma");

let redesenhoPendente = false;

function celulaXParaPixel(celulaX) {
    return (celulaX - estado.camera.deslocamentoX) * estado.camera.pixelsPorCelula;
}

function celulaZParaPixel(celulaZ) {
    return (celulaZ - estado.camera.deslocamentoZ) * estado.camera.pixelsPorCelula;
}

export function pixelParaCelulaX(pixel) {
    return pixel / estado.camera.pixelsPorCelula + estado.camera.deslocamentoX;
}

export function pixelParaCelulaZ(pixel) {
    return pixel / estado.camera.pixelsPorCelula + estado.camera.deslocamentoZ;
}

function calcularLimitesVisiveis() {
    const totalCelulasX = estado.projetoAberto.dimensaoX;
    const totalCelulasZ = estado.projetoAberto.dimensaoZ;

    return {
        primeiraCelulaX: Math.max(0, Math.floor(estado.camera.deslocamentoX)),
        ultimaCelulaX: Math.min(totalCelulasX, Math.ceil(pixelParaCelulaX(gridDesenho.width))),
        primeiraCelulaZ: Math.max(0, Math.floor(estado.camera.deslocamentoZ)),
        ultimaCelulaZ: Math.min(totalCelulasZ, Math.ceil(pixelParaCelulaZ(gridDesenho.height)))
    };
}

function criarGrid() {
    if (estado.projetoAberto === null) {
        return;
    }

    const limites = calcularLimitesVisiveis();

    contexto.strokeStyle = "rgba(90, 70, 40, 0.25)";
    contexto.lineWidth = 1;

    const topo = celulaZParaPixel(limites.primeiraCelulaZ);
    const base = celulaZParaPixel(limites.ultimaCelulaZ);
    const esquerda = celulaXParaPixel(limites.primeiraCelulaX);
    const direita = celulaXParaPixel(limites.ultimaCelulaX);

    contexto.beginPath();

    for (let celulaX = limites.primeiraCelulaX; celulaX <= limites.ultimaCelulaX; celulaX++) {
        const x = celulaXParaPixel(celulaX) + 0.5;
        contexto.moveTo(x, topo);
        contexto.lineTo(x, base);
    }

    for (let celulaZ = limites.primeiraCelulaZ; celulaZ <= limites.ultimaCelulaZ; celulaZ++) {
        const z = celulaZParaPixel(celulaZ) + 0.5;
        contexto.moveTo(esquerda, z);
        contexto.lineTo(direita, z);
    }

    contexto.stroke();
}

function limitarEixo(inicio, tamanhoGrid, tamanhoVisivel, minimoVisivel) {
    const minimo = Math.min(minimoVisivel, tamanhoGrid);
    const menorInicio = minimo - tamanhoVisivel;
    const maiorInicio = tamanhoGrid - minimo;

    return Math.max(menorInicio, Math.min(inicio, maiorInicio));
}

function restringirValor(valor, minimo, maximo) {
    const minimoValido = Math.min(minimo, maximo);
    return Math.max(minimoValido, Math.min(valor, maximo));
}

function calcularTamanhoMinimoCelula(dimensaoX, dimensaoZ, celulaX, celulaZ) {
    const tamanhoPorX = celulaX / dimensaoX;
    const tamanhoPorZ = celulaZ / dimensaoZ;

    return Math.min(tamanhoPorX, tamanhoPorZ);
}

export function restringirTamanhoCelula(tamanho) {
    const minimo = calcularTamanhoMinimoCelula(estado.projetoAberto.dimensaoX, estado.projetoAberto.dimensaoZ, gridDesenho.width, gridDesenho.height);
    const minimoZoom = Math.max(minimo, 6);

    return restringirValor(tamanho, minimoZoom, 60);
}

function aplicarLimiteDeTamanho() {
    if (estado.projetoAberto === null) {
        return;
    }

    estado.camera.pixelsPorCelula = restringirTamanhoCelula(estado.camera.pixelsPorCelula);
}

function centralizarCamera() {
    const visivelX = gridDesenho.width / estado.camera.pixelsPorCelula;
    const visivelZ = gridDesenho.height / estado.camera.pixelsPorCelula;

    estado.camera.deslocamentoX = (estado.projetoAberto.dimensaoX - visivelX) / 2;
    estado.camera.deslocamentoZ = (estado.projetoAberto.dimensaoZ - visivelZ) / 2;
}

function limitarCamera() {
    if (estado.projetoAberto === null) {
        return;
    }

    const visivelX = gridDesenho.width / estado.camera.pixelsPorCelula;
    const visivelZ = gridDesenho.height / estado.camera.pixelsPorCelula;

    estado.camera.deslocamentoX = limitarEixo(estado.camera.deslocamentoX, estado.projetoAberto.dimensaoX, visivelX, 40 / estado.camera.pixelsPorCelula);
    estado.camera.deslocamentoZ = limitarEixo(estado.camera.deslocamentoZ, estado.projetoAberto.dimensaoZ, visivelZ, 40 / estado.camera.pixelsPorCelula);
}

const opacidadeCamadaYAbaixo = 0.3;

function desenharCamadaY(nivelY, opacidade) {
    const limites = calcularLimitesVisiveis();
    const tamanho = estado.camera.pixelsPorCelula;
    const idEmEdicao = estado.previaForma !== null ? estado.previaForma.idForma : null;
    const selecaoCamadaAtual = estado.previaSelecao !== null && estado.previaSelecao.nivelY === nivelY && estado.camadaAtiva === nivelY;
    let corAtual = null;

    contexto.globalAlpha = opacidade;
  
    celulasPercorrer(nivelY, limites, (celulaX, celulaZ, lista) => {
        const celula = lista[0];

        if (idEmEdicao !== null && celula.idForma === idEmEdicao) {
            return;
        }

        if (selecaoCamadaAtual && estado.previaSelecao.chaves.has(celulasMontarChave(celulaX, celulaZ))) {
            return;
        }

        if (celula.cor !== corAtual) {
            contexto.fillStyle = celula.cor;
            corAtual = celula.cor;
        }

        contexto.fillRect(celulaXParaPixel(celulaX), celulaZParaPixel(celulaZ), tamanho, tamanho);
    });

    contexto.globalAlpha = 1;
}

function desenharCelulas() {
    if (estado.projetoAberto === null) {
        return;
    }

    if (estado.camadaAtiva > 1) {
        desenharCamadaY(estado.camadaAtiva - 1, opacidadeCamadaYAbaixo);
    }

    desenharCamadaY(estado.camadaAtiva, 1);
}

function desenharPreviaForma() {
    if (estado.previaForma === null) {
        return;
    }

    const limites = calcularLimitesVisiveis();
    const tamanho = estado.camera.pixelsPorCelula;
    const origemX = estado.previaForma.forma.posicaoX;
    const origemZ = estado.previaForma.forma.posicaoZ;

    contexto.globalAlpha = 0.6;
    contexto.fillStyle = estado.previaForma.forma.cor;

    for (const celula of estado.previaForma.celulas) {
        const celulaX = celula.celulaX + origemX;
        const celulaZ = celula.celulaZ + origemZ;

        if (celulaX < limites.primeiraCelulaX || celulaX >= limites.ultimaCelulaX
            || celulaZ < limites.primeiraCelulaZ || celulaZ >= limites.ultimaCelulaZ) {
            continue;
        }

        contexto.fillRect(celulaXParaPixel(celulaX), celulaZParaPixel(celulaZ), tamanho, tamanho);
    }

    contexto.globalAlpha = 1;
}

function desenharPreviaSelecao() {
    if (estado.previaSelecao === null) {
        return;
    }

    const limites = calcularLimitesVisiveis();
    const tamanho = estado.camera.pixelsPorCelula;
    const deslocamentoX = estado.previaSelecao.deslocamentoX;
    const deslocamentoZ = estado.previaSelecao.deslocamentoZ;
    let corAtual = null;

    contexto.globalAlpha = 0.6;

    for (const celula of estado.previaSelecao.celulas) {
        const celulaX = celula.celulaX + deslocamentoX;
        const celulaZ = celula.celulaZ + deslocamentoZ;

        if (celulaX < limites.primeiraCelulaX || celulaX >= limites.ultimaCelulaX
            || celulaZ < limites.primeiraCelulaZ || celulaZ >= limites.ultimaCelulaZ) {
            continue;
        }

        if (celula.cor !== corAtual) {
            contexto.fillStyle = celula.cor;
            corAtual = celula.cor;
        }

        contexto.fillRect(celulaXParaPixel(celulaX), celulaZParaPixel(celulaZ), tamanho, tamanho);
    }

    contexto.globalAlpha = 1;
}

const areaContorno = 2;
const areaContornoCor = "rgba(200, 60, 60, 0.85)";
const areaPreenchimentoCor = "rgba(200, 60, 60, 0.15)";

function desenharAreaSelecao() {
    if (estado.areaSelecao === null) {
        return;
    }

    const tamanho = estado.camera.pixelsPorCelula;
    const primeiraCelulaX = Math.min(estado.areaSelecao.celulaX1, estado.areaSelecao.celulaX2);
    const ultimaCelulaX = Math.max(estado.areaSelecao.celulaX1, estado.areaSelecao.celulaX2) + 1;
    const primeiraCelulaZ = Math.min(estado.areaSelecao.celulaZ1, estado.areaSelecao.celulaZ2);
    const ultimaCelulaZ = Math.max(estado.areaSelecao.celulaZ1, estado.areaSelecao.celulaZ2) + 1;

    const x = celulaXParaPixel(primeiraCelulaX);
    const z = celulaZParaPixel(primeiraCelulaZ);
    const dimensaoX = (ultimaCelulaX - primeiraCelulaX) * tamanho;
    const dimensaoZ = (ultimaCelulaZ - primeiraCelulaZ) * tamanho;

    contexto.fillStyle = areaPreenchimentoCor;
    contexto.fillRect(x, z, dimensaoX, dimensaoZ);

    contexto.strokeStyle = areaContornoCor;
    contexto.lineWidth = areaContorno;
    contexto.strokeRect(x + areaContorno / 2, z + areaContorno / 2, dimensaoX - areaContorno, dimensaoZ - areaContorno);
}

function limparDesenho() {
    contexto.clearRect(0, 0, gridDesenho.width, gridDesenho.height);
}

const destaqueContorno = 1.5;
const destaqueContornoCor = "rgba(90, 70, 40, 0.50)";
const destaqueDegradeCentro = "rgba(247, 240, 223, 0)";
const destaqueDegradeBorda = "rgba(247, 240, 223, 0.7)";

function destacarCelula() {
    if (estado.projetoAberto === null || estado.celulaDestacada === null) {
        return;
    }

    const tamanho = estado.camera.pixelsPorCelula;
    const x = celulaXParaPixel(estado.celulaDestacada.celulaX);
    const z = celulaZParaPixel(estado.celulaDestacada.celulaZ);
    const centroX = x + tamanho / 2;
    const centroZ = z + tamanho / 2;

    const degrade = contexto.createRadialGradient(centroX, centroZ, 0, centroX, centroZ, tamanho * Math.SQRT1_2);
    degrade.addColorStop(0, destaqueDegradeCentro);
    degrade.addColorStop(1, destaqueDegradeBorda);

    contexto.fillStyle = degrade;
    contexto.fillRect(x, z, tamanho, tamanho);

    contexto.strokeStyle = destaqueContornoCor;
    contexto.lineWidth = destaqueContorno;
    contexto.strokeRect(
        x + destaqueContorno / 2,
        z + destaqueContorno / 2,
        tamanho - destaqueContorno,
        tamanho - destaqueContorno
    );
}

export function verificarPosicaoCelula(celulaX, celulaZ) {
    return celulaX >= 0 && celulaX < estado.projetoAberto.dimensaoX
        && celulaZ >= 0 && celulaZ < estado.projetoAberto.dimensaoZ;
}

export function centroVisivelCelula() {
    const celulaX = Math.floor(pixelParaCelulaX(gridDesenho.width / 2));
    const celulaZ = Math.floor(pixelParaCelulaZ(gridDesenho.height / 2));

    return {
        celulaX: restringirValor(celulaX, 0, estado.projetoAberto.dimensaoX - 1),
        celulaZ: restringirValor(celulaZ, 0, estado.projetoAberto.dimensaoZ - 1)
    };
}

function redesenhar() {
    redesenhoPendente = false;
    aplicarLimiteDeTamanho();
    limitarCamera();
    limparDesenho();
    desenharCelulas();
    desenharPreviaForma();
    desenharPreviaSelecao();
    desenharAreaSelecao();
    criarGrid();
    destacarCelula();

    gridPrevia.hidden = estado.previaForma === null;
    gridPropriedadesForma.hidden = estado.previaForma === null;

    listaMarcarSelecionada();
}

export function pedirRedesenho() {
    if (redesenhoPendente) {
        return;
    }

    redesenhoPendente = true;
    requestAnimationFrame(redesenhar);
}

function reiniciarCamadaY() {
    estado.camadaAtiva = 1;
    camadaYCampo.value = estado.camadaAtiva;
    camadaYSlider.max = celulasLimiteCamadaY(estado.camadaAtiva);
    camadaYSlider.value = estado.camadaAtiva;
}

function reiniciarCamera() {
    estado.camera.pixelsPorCelula = restringirTamanhoCelula(20);
    centralizarCamera();
}

function carregarFormas(camadas) {
    for (const camadaY of camadas) {
        for (const forma of camadaY.formas ?? []) {
            estado.formas.set(forma.idForma, Object.freeze({
                idForma: forma.idForma,
                nivelY: camadaY.nivelY,
                nome: forma.tipo === "poligono" ? "Polígono " + forma.idForma : "Superelipse " + forma.idForma,
                tipo: forma.tipo,
                estilo: forma.estilo,
                cor: forma.cor,
                posicaoX: forma.posicaoX,
                posicaoZ: forma.posicaoZ,
                dimensaoX: forma.dimensaoX,
                dimensaoZ: forma.dimensaoZ,
                rotacao: forma.rotacao,
                lados: forma.lados,
                expoente: forma.expoente,
                bloqueado: forma.bloqueado,
            }));
        }
    }

    estado.proximaIdForma = estado.formas.size + 1;
}

export function exibirProjeto(projeto) {
    const { camadas, ...dadosProjeto} = projeto;

    estado.projetoAberto = dadosProjeto;
    celulasDescartar();
    historicoZerar();
    estado.formas = new Map();
    estado.proximaIdForma = 1;
    estado.previaForma = null;
    estado.previaSelecao = null;
    estado.areaSelecao = null;
    celulasCarregar(camadas ?? []);
    carregarFormas(camadas ?? []);
    estado.celulaDestacada = null;
    reiniciarCamadaY();
    reiniciarCamera();
    estado.abaAtiva = "cor";
    estado.alteracoesPendentes = false;
    gridMensagemVazio.hidden = true;
    gridDesenho.hidden = false;
    pedirRedesenho();
    abasSincronizar();
    listaSincronizar();
    guardarUltimoProjeto(projeto.idProjeto);
}

export function limparProjeto() {
    estado.projetoAberto = null;
    celulasDescartar();
    historicoZerar();
    estado.formas = new Map();
    estado.proximaIdForma = 1;
    estado.previaForma = null;
    estado.previaSelecao = null;
    estado.areaSelecao = null;
    estado.celulaDestacada = null;
    reiniciarCamadaY();
    estado.abaAtiva = null;
    estado.alteracoesPendentes = false;
    gridDesenho.hidden = true;
    gridMensagemVazio.hidden = false;
    abasSincronizar();
    listaSincronizar();
    pedirRedesenho();
}

function ajustarTamanhoGrid() {
    gridDesenho.width = gridGrid.clientWidth;
    gridDesenho.height = gridGrid.clientHeight;
    pedirRedesenho();
}

window.addEventListener("resize", ajustarTamanhoGrid);

ajustarTamanhoGrid();