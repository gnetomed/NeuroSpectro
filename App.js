// --- 1. Base de Dados (Simulando o JSON) ---
const db = {
    metabolites: {
        naa: { name: "NAA", ppm: 2.02 },
        cr:  { name: "Creatina", ppm: 3.02 },
        cho: { name: "Colina", ppm: 3.22 },
        lac: { name: "Lactato", ppm: 1.33 },
        lip: { name: "Lipídios", ppm: 1.3 }, // Frequente sobreposição com Lactato
        ala: { name: "Alanina", ppm: 1.48 },
        mi:  { name: "Mio-Inositol", ppm: 3.56 },
        aa:  { name: "Aminoácidos", ppm: 0.9 } 
    },
    pathologies: {
        normal: {
            name: "Cérebro Normal",
            description: "Espectro normal caracterizado pela 'Linha de Hunter' ascendente: o pico de NAA é o maior, seguido pela Creatina e depois Colina.",
            pearl: "Ângulo de Hunter preservado: NAA > Cr > Cho.",
            peaks: [
                { id: "naa", height: 100, width: 0.15 },
                { id: "cr",  height: 60,  width: 0.15 },
                { id: "cho", height: 45,  width: 0.15 },
                { id: "mi",  height: 20,  width: 0.2  }
            ]
        },
        gbm: {
            name: "Glioblastoma Multiforme",
            description: "Inversão clássica da relação Cho/NAA. Proliferação celular intensa (Colina alta) e destruição neuronal (NAA baixo). Necrose evidente.",
            pearl: "Picos elevados de Lipídios/Lactato indicam necrose tumoral. Cho/NAA geralmente > 2.0.",
            peaks: [
                { id: "naa", height: 20,  width: 0.2 },
                { id: "cr",  height: 40,  width: 0.15 },
                { id: "cho", height: 120, width: 0.25 }, // Colina muito alta e larga
                { id: "lip", height: 90,  width: 0.4 },  // Lipídios largos (necrose)
                { id: "lac", height: 60,  width: 0.15 }
            ]
        },
        meningioma: {
            name: "Meningioma",
            description: "Tumor extra-axial (sem neurônios), portanto NAA é virtualmente ausente. Colina elevada.",
            pearl: "A ausência de NAA é a chave. Pode haver pico de Alanina (1.48 ppm) invertido em TE longo.",
            peaks: [
                { id: "naa", height: 5,   width: 0.1 }, // Quase zero
                { id: "cr",  height: 30,  width: 0.15 },
                { id: "cho", height: 110, width: 0.2 },
                { id: "ala", height: 40,  width: 0.15 } // Pico característico
            ]
        },
        abscess: {
            name: "Abcesso Piogênico",
            description: "Metabolismo anaeróbico de bactérias e proteólise. Picos de aminoácidos (Valina, Leucina, Isoleucina) e Acetato/Succinato.",
            pearl: "Diferencia-se de tumores necróticos pela ausência/baixa de Colina e presença de aminoácidos (0.9 ppm) e Succinato/Acetato.",
            peaks: [
                { id: "naa", height: 10, width: 0.1 },
                { id: "cho", height: 20, width: 0.15 },
                { id: "lac", height: 100, width: 0.2 },
                { id: "aa",  height: 70,  width: 0.3 }, // Aminoácidos
                { id: "lip", height: 40,  width: 0.3 }
            ]
        },
        isquemia: {
            name: "Isquemia Aguda",
            description: "Falência energética e mudança para metabolismo anaeróbico.",
            pearl: "Pico maciço de Lactato com redução progressiva de NAA (morte neuronal).",
            peaks: [
                { id: "naa", height: 40,  width: 0.2 },
                { id: "cr",  height: 50,  width: 0.15 },
                { id: "cho", height: 45,  width: 0.15 },
                { id: "lac", height: 130, width: 0.2 } // Lactato dominante
            ]
        }
    }
};

// --- 2. Funções Matemáticas para Gerar a Curva ---

// Função Gaussiana para simular o formato do pico
function gaussian(x, height, center, width) {
    return height * Math.exp(-Math.pow(x - center, 2) / (2 * Math.pow(width, 2)));
}

// Gera array de pontos (X e Y) para o Chart.js
function generateSpectrumData(pathologyKey) {
    const pathology = db.pathologies[pathologyKey];
    const dataPoints = [];
    
    // Geramos pontos de 4.5 ppm até 0.0 ppm (resolução de 0.01)
    for (let ppm = 4.5; ppm >= 0.0; ppm -= 0.01) {
        let yValue = 0; // Ruído base (baseline)
        
        // Soma a contribuição de cada metabólito neste ponto X
        pathology.peaks.forEach(peak => {
            const metInfo = db.metabolites[peak.id];
            // Soma a gaussiana deste pico específico
            yValue += gaussian(ppm, peak.height, metInfo.ppm, peak.width);
        });
        
        // Adiciona um pouco de "ruído" aleatório para parecer exame real
        yValue += Math.random() * 2; 

        dataPoints.push({ x: ppm, y: yValue });
    }
    return dataPoints;
}

// --- 3. Configuração do Chart.js ---

const ctx = document.getElementById('spectroChart').getContext('2d');
let myChart;

function initChart() {
    // Geramos os dados do cérebro normal uma única vez para usar de fundo
    const normalData = generateSpectrumData('normal');
    
    // Dados iniciais (começa com normal sobre normal)
    const initialActiveData = generateSpectrumData('normal');

    const config = {
        type: 'line',
        data: {
            datasets: [
                // DATASET 0: A Sombra (Referência Normal)
                // Desenhamos primeiro para ficar "atrás" da linha colorida
                {
                    label: 'Referência (Normal)',
                    data: normalData,
                    borderColor: 'rgba(100, 100, 100, 0.3)', // Cinza escuro
                    backgroundColor: 'rgba(100, 100, 100, 0.1)', // Preenchimento leve
                    borderWidth: 1, // Linha fina
                    borderDash: [5, 5], // Linha pontilhada para diferenciar
                    pointRadius: 0,
                    fill: true,
                    tension: 0.4
                },
                // DATASET 1: A Patologia Ativa (Colorida)
                {
                    label: 'Espectroscopia Atual',
                    data: initialActiveData,
                    borderColor: '#00bcd4', // Ciano vibrante
                    backgroundColor: 'rgba(0, 188, 212, 0.2)', // Preenchimento
                    borderWidth: 3, // Linha mais grossa que a sombra
                    pointRadius: 0,
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            interaction: {
                intersect: false,
                mode: 'index',
            },
            plugins: {
                legend: { 
                    display: true, // Agora mostramos a legenda para identificar a sombra
                    labels: { color: '#a0a0a0' }
                }, 
                tooltip: {
                    enabled: true,
                    mode: 'index', // Mostra os valores das duas curvas ao passar o mouse
                    callbacks: {
                        label: function(context) {
                            return `${context.dataset.label}: ${context.parsed.y.toFixed(1)}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    type: 'linear',
                    reverse: true, // Mantendo o padrão da direita para esquerda
                    title: {
                        display: true,
                        text: 'Chemical Shift (ppm)',
                        color: '#a0a0a0'
                    },
                    min: 0,
                    max: 4.5,
                    grid: { color: '#333' },
                    ticks: { color: '#a0a0a0' }
                },
                y: {
                    display: false,
                    min: 0
                }
            }
        }
    };

    myChart = new Chart(ctx, config);
}

// --- 4. Interatividade ---

const selectElement = document.getElementById('pathologySelect');
const infoTitle = document.getElementById('infoTitle');
const infoDesc = document.getElementById('infoDesc');
const infoPearl = document.getElementById('infoPearl');

selectElement.addEventListener('change', (e) => {
    const selectedKey = e.target.value;
    const pathData = db.pathologies[selectedKey];

    // 1. Gera os novos dados da patologia selecionada
    const newData = generateSpectrumData(selectedKey);
    
    // 2. Atualiza APENAS o Dataset 1 (o colorido), mantendo o Dataset 0 (sombra) intacto
    myChart.data.datasets[1].data = newData;
    
    // Se a pessoa selecionar "Normal", a linha colorida vai cobrir a sombra perfeitamente.
    // Opcional: mudar a cor se for patológico, mas manteremos Ciano por enquanto.
    
    myChart.update();

    // 3. Atualiza os textos explicativos
    infoTitle.innerText = pathData.name;
    infoDesc.innerText = pathData.description;
    infoPearl.innerText = "Dica: " + pathData.pearl;
});

// Inicializa
initChart();