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
processor_ternario = AutoImageProcessor.from_pretrained("kiselyovd/chest-xray-classifier")
modelo_ternario_base = AutoModelForImageClassification.from_pretrained("kiselyovd/chest-xray-classifier")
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
        
        pred_id = int(probs.argmax())
        label = modelo_ternario_base.config.id2label[pred_id].upper()
        confianca = round(float(probs[pred_id]) * 100, 2)
        return label, confianca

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
            detail=f"Imagem inválida. Isso parece ser outra coisa e não um Raio-X de tórax (Confiança: {confianca_filtro}%)."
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