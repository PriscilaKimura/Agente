# 🔍 Assistente de Diagnóstico de Erros em Integrações SAP

Aplicação web interna para diagnóstico inicial de erros em integrações realizadas via APIs próprias que consomem o SAP Service Layer.
Acesse pelo link: https://agentesap.vercel.app/

## 📋 Descrição

Aplicação web simples que permite aos desenvolvedores, suporte e implantação colar erros ou logs de integração e receber uma análise estruturada com:
- **Camada provável do erro** (API da Empresa, Comunicação com Service Layer, Regra de Negócio do SAP)
- **Tipo do erro** (Validação, Cadastro, Preço, Fiscal, Autenticação, Comunicação, Processo)
- **Explicação clara** em linguagem simples
- **Possíveis causas** comuns nesse tipo de integração
- **Próximos passos** sugeridos (quem deve agir e o que validar)

## 🎯 Contexto

- A empresa desenvolve APIs internas que se comunicam com o SAP via SAP Service Layer
- Os erros podem surgir em três camadas:
  1. **API da Empresa**: validação, contrato, lógica
  2. **Comunicação com Service Layer**: conectividade, autenticação, timeout
  3. **Regra de Negócio do SAP**: validações, cadastros, processos do SAP
- Erros são visualizados principalmente em respostas HTTP, logs da aplicação e testes via Postman

## 🚀 Como executar

### Pré-requisitos
- Node.js (versão 14 ou superior)
- npm ou yarn

### Instalação

1. Instale as dependências:
```bash
npm install
```

2. (Opcional) Configure a API OpenAI para análises mais avançadas:
   - Copie o arquivo `.env.example` para `.env`
   - Adicione sua chave da API OpenAI:
   ```
   OPENAI_API_KEY=sua_chave_aqui
   ```
   - Se não configurar, a aplicação usará análise básica baseada em padrões

3. Inicie o servidor:
```bash
npm start
```

4. Acesse no navegador:
```
http://localhost:3000
```

## 🎯 Funcionalidades

- Interface simples e intuitiva
- Análise de erros em tempo real
- Respostas estruturadas e claras
- Funciona com ou sem API de IA (modo básico disponível)

## 📝 Exemplos de erros para teste

- `HTTP 400 - Material 12345 does not exist in plant 1000`
- `HTTP 401 - Unauthorized`
- `HTTP 500 - Internal Server Error during order integration`
- `Pricing condition not found`
- `HTTP 404 - Service not found`

## 🛠️ Tecnologias

- **Frontend**: HTML, CSS, JavaScript puro
- **Backend**: Node.js + Express
- **IA**: OpenAI API (opcional)

## 📁 Estrutura do projeto

```
.
├── server.js          # Servidor Express e lógica de análise
├── package.json       # Dependências do projeto
├── .env.example       # Exemplo de variáveis de ambiente
├── README.md          # Este arquivo
└── public/
    ├── index.html     # Interface do usuário
    ├── style.css      # Estilos
    └── script.js      # Lógica do frontend
```

## ⚠️ Notas importantes

- Esta aplicação **NÃO** se conecta a sistemas SAP reais
- **NÃO** requer autenticação ou login
- **NÃO** debuga código ou resolve erros automaticamente
- Foco em **explicar e orientar** o próximo passo correto
- Identifica a provável camada onde o erro ocorreu
- Classifica o tipo de erro de forma estruturada
- Análise básica funciona sem API key, mas análise com IA requer configuração
- Quando não houver confiança suficiente, assume explicitamente a limitação e orienta análise humana

## 📄 Licença

ISC

