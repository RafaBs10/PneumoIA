from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from transformers import pipeline, AutoImageProcessor, AutoModelForImageClassification
from PIL import Image
import torch
import io

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

print("Carregando modelos...")

# NOVO: Modelo Zero-Shot para Filtragem (OOD - Out of Distribution)
modelo_filtro = pipeline(
    "zero-shot-image-classification",
    model="openai/clip-vit-base-patch32"
)

# 1. Modelo de Detecção de Pneumonia
modelo_binario = pipeline(
    "image-classification",
    model="lxyuan/vit-xray-pneumonia-classification"
)

# 2. Modelo de Subtipo (Bacteriana/Viral)
processor_ternario = AutoImageProcessor.from_pretrained("kiselyovd/chest-xray-classifier", trust_remote_code=True)
modelo_ternario_base = AutoModelForImageClassification.from_pretrained("kiselyovd/chest-xray-classifier", trust_remote_code=True)
modelo_ternario_base.eval()

print("Modelos carregados com sucesso!")

def verificar_se_eh_raiox(imagem):
    """
    Verifica se a imagem é um Raio-X de pulmão ou algo totalmente diferente.
    """
    labels_candidatos = ["a chest x-ray", "a random picture, animal, object, or drawing"]
    resultado = modelo_filtro(imagem, candidate_labels=labels_candidatos)
    
    # Pega o item com a maior probabilidade (score)
    melhor_label = resultado[0]["label"]
    confianca = round(resultado[0]["score"] * 100, 2)
    
    if melhor_label == "a chest x-ray":
        return True, confianca
    else:
        return False, confianca

def classificar_binario(imagem):
    resultado = modelo_binario(imagem)
    label = resultado[0]["label"].upper()
    confianca = round(resultado[0]["score"] * 100, 2)
    if "PNEUMONIA" in label:
        return "PNEUMONIA", confianca
    return "NORMAL", confianca

def classificar_subtipo(imagem):
    inputs = processor_ternario(images=imagem, return_tensors="pt")
    with torch.no_grad():
        logits = modelo_ternario_base(**inputs).logits
        probs = torch.softmax(logits, dim=-1)[0]
        
        # Encontra os IDs correspondentes a pneumonia bacteriana e viral no modelo
        id_bacteriana = None
        id_viral = None
        for idx, lbl in modelo_ternario_base.config.id2label.items():
            lbl_upper = lbl.upper()
            if "BACTERIA" in lbl_upper:
                id_bacteriana = idx
            elif "VIRAL" in lbl_upper:
                id_viral = idx

        # Se nao encontrar dinamicamente, usa os indices padrao do chest-xray-classifier
        if id_bacteriana is None:
            id_bacteriana = 0
        if id_viral is None:
            id_viral = 2

        prob_bacteriana = float(probs[id_bacteriana])
        prob_viral = float(probs[id_viral])
        soma = prob_bacteriana + prob_viral

        # Normaliza a confianca exclusivamente entre os subtipos de pneumonia
        # (assim nunca retorna 'NORMAL' como subtipo de um caso positivo de pneumonia)
        if soma > 0:
            conf_bacteriana = (prob_bacteriana / soma) * 100
            conf_viral = (prob_viral / soma) * 100
        else:
            conf_bacteriana = 50.0
            conf_viral = 50.0

        if prob_bacteriana >= prob_viral:
            return "BACTERIAL_PNEUMONIA", round(conf_bacteriana, 2)
        else:
            return "VIRAL_PNEUMONIA", round(conf_viral, 2)

@app.post("/analisar")
async def analisar(arquivo: UploadFile = File(...)):
    try:
        conteudo = await arquivo.read()
        imagem = Image.open(io.BytesIO(conteudo)).convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Arquivo inválido. Envie uma imagem válida.")

    # PASSO 1: O Filtro inteligente atua aqui
    eh_raiox, confianca_filtro = verificar_se_eh_raiox(imagem)
    if not eh_raiox:
        # Se for um macaco, ele lança um Erro 400 avisando o Frontend e interrompe a análise
        raise HTTPException(
            status_code=400, 
            detail="A imagem enviada não foi reconhecida como uma radiografia de tórax. Por favor, envie um Raio-X válido."
        )

    # PASSO 2: Se passou no filtro, roda o modelo Normal vs Pneumonia
    resultado_binario, confianca_binario = classificar_binario(imagem)
    
    if resultado_binario == "NORMAL":
        return {
            "resultado": "NORMAL",
            "confianca": confianca_binario,
            "subtipo": None,
            "confianca_subtipo": None
        }

    # PASSO 3: Se tem Pneumonia, descobre se é Viral ou Bacteriana
    subtipo, confianca_subtipo = classificar_subtipo(imagem)
    return {
        "resultado": "PNEUMONIA",
        "confianca": confianca_binario,
        "subtipo": subtipo,
        "confianca_subtipo": confianca_subtipo
    }

@app.get("/")
def raiz():
    return {"status": "PneumoIA API rodando com Filtro OOD!"}