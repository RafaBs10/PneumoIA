# 🫁 PneumoIA

Sistema web de apoio ao diagnóstico de pneumonia em imagens de raio-X utilizando inteligência artificial.

Desenvolvido como Trabalho de Conclusão de Curso (TCC) no **CEFET-MG — Unidade Contagem, Informática III**.

**Autores:** Luan Henrique Neves Miranda, Miguel Silva Rodrigues, Rafael Borges Silva  
**Orientadora:** Prof. Elizabeth Duane Santos da Costa  
**Coorientadora:** Prof. Camila Prósperi de Castro

---

## 🧠 Como funciona

O sistema utiliza três modelos de IA em pipeline sequencial para garantir segurança e precisão:

1. **`openai/clip-vit-base-patch32`** — Filtro OOD (Out-of-Distribution). Impede que o sistema processe e emita laudos falsos para imagens que não sejam de um raio-X de pulmão (como fotos aleatórias, animais ou objetos).
2. **`lxyuan/vit-xray-pneumonia-classification`** — Detecta se há pneumonia na imagem de raio-X (acurácia: 97,28%).
3. **`kiselyovd/chest-xray-classifier`** — Se houver pneumonia, classifica o subtipo: bacteriana ou viral (acurácia: 91,51%).

---

## 🗂️ Estrutura do projeto

```text
PneumoIA/
├── backend/
│   ├── api.py               # API FastAPI com os modelos de IA
│   └── requirements.txt     # Dependências Python
└── paginas_pneumoia/        # Frontend React (Vite)
    ├── src/
    │   ├── lib/supabase.js  # Conexão com Banco de Dados e Auth
    │   ├── paginas/         # Telas (Login, Cadastro, Novo Exame, Dashboard)
    │   └── App.jsx          # Configuração de Rotas Protegidas (Guards)
```

---

## ⚙️ Pré-requisitos (Local)

- [Python 3.10+](https://www.python.org/downloads/)
- [Node.js LTS](https://nodejs.org/)
- Conexão com internet (para baixar os modelos e se comunicar com o Supabase)

---

## 🚀 Como rodar localmente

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

Aguarde a mensagem `Application startup complete` — na primeira vez os modelos serão baixados automaticamente da Hugging Face (~2GB total).

### 3. Inicie o frontend

Abra um **segundo terminal** na pasta `paginas_pneumoia` e rode:

```bash
cd paginas_pneumoia
npm install
npm run dev
```

### 4. Acesse o sistema

Abra o navegador em:

```text
http://localhost:5173
```

---

## 🌐 Arquitetura de Implantação

O sistema é projetado com uma arquitetura desacoplada (Frontend/Backend) e está preparado para implantação em ambientes de nuvem (Cloud Computing) ou instâncias locais:
- **Frontend:** Suporta implantação estática ou serverless (configurável via variável de ambiente `VITE_API_URL`).
- **Backend (API de IA):** Requer um ambiente com pelo menos 2GB de memória RAM disponível para a alocação e inferência dos modelos PyTorch. Pode ser conteinerizado ou hospedado em plataformas PaaS compatíveis com Python ASGI.

---

## 🖥️ Como usar

1. Crie uma conta na tela de Cadastro.
2. Acesse o sistema via Login.
3. Vá até **Novo Exame** e insira os dados do paciente.
4. Faça upload de uma imagem de raio-X (PNG, JPG ou JPEG).
5. Clique em **Analisar**.
6. O resultado será exibido e salvo automaticamente no **Dashboard** do seu perfil médico, contendo:
   - Classificação: **NORMAL** ou **PNEUMONIA**
   - Percentual de confiança
   - Subtipo (bacteriana ou viral)
   - Data e Hora

---

## ⚠️ Limitações

- O sistema foi desenvolvido como ferramenta de **apoio ao diagnóstico**, não substituindo a avaliação médica profissional.
- Os modelos foram treinados em imagens pediátricas — o desempenho em adultos pode variar.
- O dataset utilizado contempla apenas pneumonia bacteriana e viral, não incluindo pneumonia fúngica ou por aspiração.

---

## 📚 Tecnologias utilizadas

| Camada | Tecnologia |
|---|---|
| Frontend | React, Vite, React Router |
| Backend | Python, FastAPI, Uvicorn |
| Banco de Dados | Supabase (PostgreSQL, Auth, Storage) |
| IA | Hugging Face Transformers, PyTorch |
| Modelos | CLIP, ViT (Vision Transformer), ConvNeXt-V2 |
