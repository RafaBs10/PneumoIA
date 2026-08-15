# 🫁 PneumoIA

Sistema web de apoio ao diagnóstico de pneumonia em imagens de raio-X utilizando inteligência artificial.

Desenvolvido como Trabalho de Conclusão de Curso (TCC) no **CEFET-MG — Unidade Contagem, Informática III**.

**Autores:** Luan Henrique Neves Miranda, Miguel Silva Rodrigues, Rafael Borges Silva  
**Orientadora:** Prof. Elizabeth Duane Santos da Costa  
**Coorientadora:** Prof. Camila Prósperi de Castro

---

## 🧠 Como funciona

O sistema utiliza dois modelos de IA em pipeline sequencial:

1. **`lxyuan/vit-xray-pneumonia-classification`** — detecta se há pneumonia na imagem (acurácia: 97,28%)
2. **`kiselyovd/chest-xray-classifier`** — se houver pneumonia, classifica o subtipo: bacteriana ou viral (acurácia: 91,51%)

---

## 🗂️ Estrutura do projeto

```
PneumoIA/
├── backend/
│   ├── api.py               # API FastAPI com os modelos de IA
│   └── requirements.txt     # Dependências Python
└── paginas_pneumoia/        # Frontend React (Vite)
    └── src/
        └── paginas/
            └── novo-exame/  # Página de análise de imagens
```

---

## ⚙️ Pré-requisitos

- [Python 3.10+](https://www.python.org/downloads/)
- [Node.js LTS](https://nodejs.org/)
- Conexão com internet na primeira execução (para baixar os modelos ~500MB)

---

## 🚀 Como rodar

### 1. Clone o repositório

```bash
git clone https://github.com/RafaBs10/PneumoIA.git
cd PneumoIA
```

### 2. Inicie o backend

Abra um terminal na pasta `backend` e rode:

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn api:app --host 0.0.0.0 --port 8000
```

Aguarde a mensagem `Application startup complete` — na primeira vez os modelos serão baixados automaticamente do Hugging Face (~500MB).

### 3. Inicie o frontend

Abra um **segundo terminal** na pasta `paginas_pneumoia` e rode:

```bash
cd paginas_pneumoia
npm install
npm run dev
```

### 4. Acesse o sistema

Abra o navegador em:

```
http://localhost:5173
```

---

## 🖥️ Como usar

1. Faça login ou cadastre-se
2. Vá até **Novo Exame**
3. Digite o ID do paciente
4. Faça upload de uma imagem de raio-X (PNG, JPG ou JPEG)
5. Clique em **Analisar**
6. O resultado aparecerá com:
   - Classificação: **NORMAL** ou **PNEUMONIA**
   - Percentual de confiança
   - Subtipo (bacteriana ou viral), caso haja pneumonia

---

## ⚠️ Limitações

- O sistema foi desenvolvido como ferramenta de **apoio ao diagnóstico**, não substituindo a avaliação médica
- Os modelos foram treinados em imagens pediátricas — o desempenho em adultos pode variar
- O dataset utilizado contempla apenas pneumonia bacteriana e viral, não incluindo pneumonia fúngica ou por aspiração

---

## 📚 Tecnologias utilizadas

| Camada | Tecnologia |
|---|---|
| Frontend | React, Vite, React Router |
| Backend | Python, FastAPI, Uvicorn |
| IA | Hugging Face Transformers, PyTorch |
| Modelos | ViT (Vision Transformer), ConvNeXt-V2 |
| Dataset | Chest X-Ray Images (Pneumonia) — Kaggle |
