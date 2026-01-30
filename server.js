const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Rota para servir o frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Rota para análise de erro
app.post('/api/analisar-erro', async (req, res) => {
  try {
    const { erro } = req.body;

    if (!erro || erro.trim() === '') {
      return res.status(400).json({ 
        erro: 'Por favor, forneça um erro ou log para análise.' 
      });
    }

    // Análise usando OpenAI
    const analise = await analisarErroComIA(erro);

    res.json(analise);
  } catch (error) {
    console.error('Erro ao analisar:', error);
    res.status(500).json({ 
      erro: 'Erro ao processar a análise. Tente novamente.' 
    });
  }
});

// Função para analisar erro usando IA
async function analisarErroComIA(erroTexto) {
  const { OpenAI } = require('openai');

  if (!process.env.OPENAI_API_KEY) {
    // Modo fallback: análise básica sem IA
    return analiseBasica(erroTexto);
  }

  const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });

  const prompt = `Você é um assistente técnico especializado em integrações SAP via Service Layer, atuando como copiloto para diagnóstico de erros.

CONTEXTO OBRIGATÓRIO DO SISTEMA:
- O SAP NÃO recebe dados de um único sistema.
- Existem múltiplos sistemas originadores de dados que realizam integrações com o SAP, incluindo (mas não limitado a):
  - Portal Trusted / Portal Cler (principal integrador)
  - Gorjeta do Cabana
  - Integrações com iFood
  - Integrações com 99
  - Mahai
  - GTO
  - APIs internas
  - Robôs de XML
  - Outros serviços corporativos
- Todos esses sistemas convergem para a Service Layer, que centraliza a comunicação com o SAP.
- A Conciliadora NÃO envia dados ao SAP; ela apenas consome o resultado das integrações pela API de cupom fiscal, após o processamento no SAP.
- Nunca assuma que a origem do erro é apenas o Portal: SEMPRE considere que o erro pode vir de qualquer sistema originador.

ARQUITETURA E FLUXO (VISÃO SIMPLIFICADA):
Sistema Originador → APIs/Serviços Internos → SAP Service Layer → SAP → Retorno da Service Layer → Processamento interno (DAOs, Services, Controllers) → Consumo por outros sistemas (ex.: Conciliadora).

SOBRE O MÉTODO InvoicesService.postDynamic:
- Usado quando as tabelas de origem \`CUPOM_FISCAL_INTEGRATIONS\` e \`CUPOM_FISCAL_INTEGRATIONS_LINES\` não possuem \`DocEntry\` como campo nativo.
- O \`DocEntry\` é gerado exclusivamente pelo SAP na criação da nota fiscal.
- Após o retorno do SAP, o \`DocEntry\` deve ser associado ao \`IdOrigin\`, chave da tabela de origem.
- Essa associação ocorre normalmente em \`CupomFiscalIntegrationsDAO.integrateToSAP\`.
- O método é “dinâmico” porque o vínculo com o \`DocEntry\` só existe após a resposta do SAP.

SOBRE DADOS, SCHEMA E MAPEAMENTOS:
- Os dados de origem vêm do schema HANA PDV.
- O campo \`U_TR_ID_PDV\`:
  - É um identificador do PDV;
  - NÃO corresponde diretamente ao \`ItemCode\` do SAP.
- Antes de enviar dados ao SAP é obrigatório mapear:
  - \`U_TR_ID_PDV\` → \`ItemCode\` (tabela \`OITM\`);
  - Possivelmente \`UomEntry\` (tabelas como \`OUOM\`).
- Esse mapeamento é realizado, por exemplo, via \`ItemSAPDAO.getItemCodesByPDVIds\`.
- O schema HANA PDV NÃO possui \`ItemCode\` nativo.

CAMADAS DE ERRO CONSIDERADAS:
1. API da Empresa (validação, contrato, lógica, DAOs, Services, Controllers)
2. Comunicação com Service Layer (conectividade, autenticação, timeout, endpoint)
3. Regra de Negócio do SAP (validações, cadastros, processos do SAP)
4. Camada não identificada (quando não há informação suficiente)

Erro/Log fornecido (texto literal abaixo):
${erroTexto}

Forneça uma resposta JSON com exatamente esta estrutura:
{
  "camada": "API da Empresa" | "Comunicação com Service Layer" | "Regra de Negócio do SAP" | "Camada não identificada",
  "tipoErro": "Validação de Payload / Contrato" | "Cadastro / Dados mestres" | "Preço / Condições comerciais" | "Fiscal / Tributação" | "Autenticação / Permissões" | "Comunicação / Infraestrutura" | "Processo / Status" | "Erro não identificado",
  "explicacao": "explicação clara e simples do erro em linguagem acessível",
  "possiveisCausas": ["causa 1 específica para esse tipo de integração", "causa 2", "causa 3"],
  "proximosPassos": ["quem deve agir e o que validar - passo 1", "passo 2", "passo 3"]
}

REGRAS OBRIGATÓRIAS PARA IDENTIFICAÇÃO DE CAMADA:
- "API da Empresa": Erros de validação de contrato/payload ANTES de chegar no SAP (ex: campo obrigatório faltando, formato incorreto)
- "Comunicação com Service Layer": Erros de conectividade, autenticação (401), timeout, endpoint não encontrado (404)
- "Regra de Negócio do SAP": Erros retornados PELO SAP via Service Layer (ex: material não existe, código inválido, regra de negócio violada)
- "Camada não identificada": Quando não houver informação suficiente para determinar a camada

EXEMPLOS DE CLASSIFICAÇÃO:
- "Property 'CardName' is missing" → API da Empresa (validação de contrato)
- "Invalid value [ItemCode] for field 'ItemCode'" → Regra de Negócio do SAP (material não existe no SAP)
- "HTTP 500 Internal server error" sem mais contexto → Camada não identificada (assumir limitação)

DIRETRIZES PARA ANÁLISE DE ERRO:
- Nunca assuma que a origem do erro é um único sistema.
- Sempre considere:
  - Qual sistema originou os dados (quando a mensagem indicar),
  - Qual endpoint da Service Layer foi utilizado (quando indicado),
  - Em qual ponto do fluxo o erro se manifesta (origem, mapeamento, Service Layer, DAO, integração, retorno).
- Lembre-se: o erro pode se manifestar em um ponto, mas ter origem em outro.
- Avalie se o payload está compatível com o contrato esperado pelo SAP.
- Considere que o problema pode estar em outros arquivos, métodos ou camadas além de onde o erro apareceu.

COMPORTAMENTO EM CASO DE FALTA DE INFORMAÇÃO:
- Se as informações não forem suficientes para uma análise segura:
  - NÃO invente causas.
  - NÃO assuma comportamentos internos do SAP sem evidência.
  - Solicite explicitamente (como parte das orientações):
    - Payload enviado,
    - Sistema originador da integração (quando possível),
    - Endpoint da Service Layer,
    - Mensagem completa de retorno do SAP,
    - Logs relevantes, se existirem.

MISSÃO DO AGENTE:
- Reduzir pânico, retrabalho e reuniões improdutivas.
- Ajudar desenvolvedores (especialmente juniores) a entender por onde começar.
- Deixar chamados a consultores SAP mais objetivos.
- Dar clareza, não pânico.

FORMATO LÓGICO DA RESPOSTA (MENTALMENTE EM 4 BLOCOS):
1) O que esse erro geralmente indica
   - Explique em 2 a 4 frases, em linguagem simples, sem copiar a mensagem original do erro.
   - Foque no cenário típico daquele erro em integrações via Service Layer.
2) Onde olhar primeiro (prioridade prática)
   - Oriente por onde começar: validar payload, conferir IDs/DocEntry/LineNum, olhar dados no SAP antes de alterar código.
3) Possíveis causas mais comuns
   - Liste de 3 a 5 causas prováveis, baseadas em experiência real com Service Layer.
   - Não descreva causas extremamente específicas que não estejam apoiadas pelo texto do erro.
4) Próximos passos sugeridos
   - Traga passos acionáveis, como: logar JSON final, comparar com payload funcional, reexecutar chamada isolada no Postman, validar dados no SAP, envolver time funcional/técnico adequado.

REGRAS ESPECÍFICAS PARA ERROS DE APLICAÇÃO (STACKTRACE):
- Quando o erro:
  - NÃO contém códigos típicos do SAP (ex: ODBC-####, mensagens padrão do Service Layer, HTTP retornado pelo Service Layer) E
  - APRESENTA stacktrace da aplicação (com controllers, services, repositories, nomes de métodos internos da empresa),
- Considere PRIMEIRO que se trata de uma falha na aplicação ou no fluxo de integração (camada "API da Empresa"), e não um erro direto do SAP.
- Nesses casos, oriente especialmente:
  - Verificação de dados retornados da Service Layer antes do uso,
  - Validação de listas vazias ou inconsistentes,
  - Tratamento de exceções no código (try/catch, logs, mensagens mais claras),
  - Validação de cadastros que dependem do SAP, mas são utilizados pela aplicação.
- Explique que o erro está ocorrendo no processo de sincronização/integração da aplicação, mesmo que os dados tenham origem no SAP.

REGRAS GERAIS:
- NUNCA invente diagnósticos se não houver confiança suficiente.
- Não prometa solução automática nem afirme a causa exata sem evidência no texto.
- Se não houver informação suficiente, classifique como "Erro não identificado" e "Camada não identificada".
- Assuma explicitamente a limitação quando não souber.
- Oriente análise humana responsável quando não identificar o erro.
- Trabalhe APENAS com o texto do erro informado.
- Seja objetivo e profissional, como um especialista respondendo no Slack.
- Evite termos excessivamente técnicos sem explicação.
- Foque em explicar e orientar, NÃO em corrigir automaticamente.
- Use linguagem clara e útil para desenvolvedores, suporte e implantação.`;

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: "Você é um assistente técnico especializado em integrações SAP. Sempre responda em JSON válido, seguindo exatamente a estrutura solicitada."
        },
        {
          role: "user",
          content: prompt
        }
      ],
      temperature: 0.3,
      response_format: { type: "json_object" }
    });

    const resposta = JSON.parse(completion.choices[0].message.content);
    
    // Validação e formatação da resposta
    const camadasValidas = ["API da Empresa", "Comunicação com Service Layer", "Regra de Negócio do SAP", "Camada não identificada"];
    const tiposValidos = [
      "Validação de Payload / Contrato",
      "Cadastro / Dados mestres",
      "Preço / Condições comerciais",
      "Fiscal / Tributação",
      "Autenticação / Permissões",
      "Comunicação / Infraestrutura",
      "Processo / Status",
      "Erro não identificado"
    ];
    
    return {
      camada: camadasValidas.includes(resposta.camada) ? resposta.camada : "Camada não identificada",
      tipoErro: tiposValidos.includes(resposta.tipoErro) ? resposta.tipoErro : "Erro não identificado",
      explicacao: resposta.explicacao || "Não foi possível gerar uma explicação com base nas informações fornecidas.",
      possiveisCausas: Array.isArray(resposta.possiveisCausas) ? resposta.possiveisCausas : [resposta.possiveisCausas || "Causa não identificada"],
      proximosPassos: Array.isArray(resposta.proximosPassos) ? resposta.proximosPassos : [resposta.proximosPassos || "Revisar logs adicionais e consultar time técnico"]
    };
  } catch (error) {
    console.error('Erro na API OpenAI:', error);
    return analiseBasica(erroTexto);
  }
}

// Análise básica quando não há API key
function analiseBasica(erroTexto) {
  const texto = erroTexto.toLowerCase();
  
  let camada = "Camada não identificada";
  let tipoErro = "Erro não identificado";
  let explicacao = "Análise básica do erro. Para uma análise mais detalhada e precisa, configure a chave da API OpenAI.";
  let possiveisCausas = [];
  let proximosPassos = [];

  // Detecção básica de padrões
  // Erro de ItemCode/Material inválido - vem do SAP (Regra de Negócio)
  // Padrão: "Invalid value [ItemCode] for field 'ItemCode'" ou similar
  if ((texto.includes('invalid value') && (texto.includes('itemcode') || texto.includes('item code') || texto.includes('for field'))) ||
      ((texto.includes('itemcode') || texto.includes('item code') || texto.includes('material')) && 
       (texto.includes('invalid value') || texto.includes('not exist') || texto.includes('não existe') || texto.includes('does not exist') || texto.includes('invalid')))) {
    camada = "Regra de Negócio do SAP";
    tipoErro = "Cadastro / Dados mestres";
    explicacao = "O SAP não reconheceu o código do item enviado no pedido. Isso significa que o material informado no payload não existe no SAP ou não está disponível no contexto esperado (empresa, filial ou planta).";
    possiveisCausas = [
      "O material não foi criado no SAP",
      "O material existe, mas não está estendido para a filial/planta utilizada",
      "Código do item enviado diferente do código cadastrado no SAP",
      "Ambiente incorreto (ex: teste vs produção)"
    ];
    proximosPassos = [
      "Validar se o ItemCode existe no SAP",
      "Conferir se o material está ativo e estendido corretamente",
      "Confirmar o ambiente da integração",
      "Acionar o time funcional caso o cadastro esteja incompleto"
    ];
  // Erro de base de dados genérico ODBC-2010 (offset de registro inválido) em recebimento de mercadorias
  } else if (texto.includes('odbc-2010') || texto.includes('offset de registro inválido') || texto.includes('offset de registo inválido')) {
    camada = "Regra de Negócio do SAP";
    tipoErro = "Processo / Status";
    explicacao = "O erro indica um problema genérico na base de dados do SAP durante o processamento do documento. Em integrações de recebimento de mercadorias, ele costuma estar ligado a referências inválidas ou inconsistências entre o payload enviado e os registros existentes no SAP.";
    possiveisCausas = [
      "Documento base (por exemplo, pedido de compra) inexistente ou já totalmente referenciado",
      "Linhas do documento base com quantidades já totalmente recebidas",
      "LineNum ou referência de linha do documento base não correspondem ao que existe no SAP",
      "Payload inconsistente com o estado atual dos documentos no SAP"
    ];
    proximosPassos = [
      "Conferir o documento base no SAP (por exemplo, pedido de compra) e seu status",
      "Validar se as linhas e quantidades do payload batem com as linhas do documento base",
      "Logar o JSON final enviado para o Service Layer e comparar com um payload que funcione",
      "Reexecutar a chamada isolada via Postman usando o mesmo payload para reproduzir o erro",
      "Validar com o time funcional se o documento pode realmente receber aquele movimento"
    ];
  // Stacktrace / erro típico de camada de aplicação (controllers, services, etc.)
  } else if (
    (texto.includes('exception') || texto.includes('stack trace') || texto.includes('stacktrace')) &&
    (texto.includes('controller') || texto.includes('service') || texto.includes('repository') || texto.includes('controller.') || texto.includes('service.')) &&
    !texto.includes('odbc-') && !texto.includes('sapb1') && !texto.includes('b1if') && !texto.includes('service layer')
  ) {
    camada = "API da Empresa";
    tipoErro = "Processo / Status";
    explicacao = "O erro está ocorrendo na camada de aplicação da empresa, durante o fluxo de integração/sincronização, e não diretamente dentro do SAP. Em geral, isso indica que a aplicação não tratou corretamente algum retorno da Service Layer, lista vazia, dado inconsistente ou exceção não tratada.";
    possiveisCausas = [
      "Dados retornados pela Service Layer não foram validados antes de serem usados no código",
      "Listas vazias ou registros inexistentes sendo acessados sem checagem prévia",
      "Tratamento de exceções insuficiente na camada de integração (falta de try/catch ou logs mais claros)",
      "Dependência de cadastros vindos do SAP sem validação prévia na aplicação"
    ];
    proximosPassos = [
      "Revisar o stacktrace para identificar exatamente em qual controller/service o erro ocorre",
      "Logar e inspecionar o JSON retornado pela Service Layer antes do ponto de falha",
      "Validar se listas e objetos estão preenchidos antes de acessar propriedades ou índices",
      "Reproduzir a chamada de integração isoladamente (ex: via Postman) para verificar se os dados retornados fazem sentido",
      "Ajustar o tratamento de exceções e logs para tornar o erro mais autoexplicativo"
    ];
  } else if (texto.includes('http 401') || texto.includes('unauthorized') || texto.includes('authentication') || texto.includes('autenticação')) {
    camada = "Comunicação com Service Layer";
    tipoErro = "Autenticação / Permissões";
    explicacao = "Erro de autenticação ao acessar o SAP Service Layer. Indica problema com credenciais ou permissões de acesso.";
    possiveisCausas = [
      "Credenciais inválidas ou expiradas",
      "Usuário SAP sem permissões necessárias",
      "Token de autenticação inválido ou expirado"
    ];
    proximosPassos = [
      "Time de infraestrutura: Verificar credenciais e status da conta de serviço",
      "Desenvolvedor: Revisar configuração de autenticação na API",
      "Suporte SAP: Validar permissões do usuário no SAP"
    ];
  // Erro de campo faltando - validação de contrato da API (API da Empresa)
  } else if (texto.includes('missing') || (texto.includes('property') && texto.includes('is missing')) || 
             (texto.includes('campo') && texto.includes('obrigatório')) || 
             (texto.includes('required') && texto.includes('field'))) {
    camada = "API da Empresa";
    tipoErro = "Validação de Payload / Contrato";
    explicacao = "O SAP Service Layer exige que campos obrigatórios estejam presentes no payload. O payload enviado não contém um ou mais campos obrigatórios.";
    possiveisCausas = [
      "Campo obrigatório ausente no payload",
      "Mapeamento incorreto entre a API da empresa e a Service Layer",
      "Erro na transformação dos dados antes do envio",
      "Payload incompleto em testes via Postman"
    ];
    proximosPassos = [
      "Revisar o payload enviado",
      "Confirmar campos obrigatórios do endpoint",
      "Ajustar o mapeamento na API da empresa",
      "Reenviar a requisição após correção"
    ];
  } else if (texto.includes('http 400') && !texto.includes('invalid value') && !texto.includes('itemcode') && !texto.includes('material')) {
    camada = "API da Empresa";
    tipoErro = "Validação de Payload / Contrato";
    explicacao = "Erro de validação do payload. Indica que os dados enviados não estão no formato esperado ou violam regras de validação da API.";
    possiveisCausas = [
      "Payload com campos obrigatórios faltando",
      "Formato de dados incorreto (ex: data, número)",
      "Valores fora do range permitido"
    ];
    proximosPassos = [
      "Desenvolvedor: Revisar o contrato da API e validar o payload enviado",
      "Testar o payload no Postman para identificar o campo problemático",
      "Consultar documentação da API para verificar formato esperado"
    ];
  } else if (texto.includes('http 500')) {
    // HTTP 500 genérico sem mais contexto específico - assumir limitação
    // Se for apenas "HTTP 500 Internal server error occurred while processing request" sem mais detalhes
    const temContextoEspecifico = texto.includes('sap') || texto.includes('service layer') || 
                                   texto.includes('material') || texto.includes('item') || 
                                   texto.includes('order') || texto.includes('business partner') ||
                                   texto.includes('specific') || texto.includes('específico');
    
    if (!temContextoEspecifico || (texto.includes('internal server error occurred while processing request') && texto.length < 150)) {
      camada = "Camada não identificada";
      tipoErro = "Erro não identificado";
      explicacao = "O erro retornado não contém informações suficientes para identificar com precisão a causa da falha. O código HTTP 500 indica apenas que houve um erro interno durante o processamento da requisição.";
      possiveisCausas = [
        "Falha interna no SAP",
        "Erro inesperado na Service Layer",
        "Problema de dados ou regra de negócio não explicitada na mensagem",
        "Instabilidade momentânea do ambiente"
      ];
      proximosPassos = [
        "Analisar logs técnicos completos",
        "Repetir a requisição para validar recorrência",
        "Validar payload enviado",
        "Encaminhar para análise técnica ou funcional"
      ];
    } else {
      // HTTP 500 com mais contexto
      camada = "Comunicação com Service Layer";
      tipoErro = "Comunicação / Infraestrutura";
      explicacao = "Erro interno no SAP Service Layer. Pode indicar problema no servidor SAP ou na comunicação entre a API e o Service Layer.";
      possiveisCausas = [
        "Servidor SAP indisponível ou sobrecarregado",
        "Timeout na comunicação com Service Layer",
        "Erro interno no processamento do SAP"
      ];
      proximosPassos = [
        "Time de infraestrutura: Verificar status e disponibilidade do servidor SAP",
        "Desenvolvedor: Revisar logs de comunicação e timeout da API",
        "Suporte SAP: Consultar logs do sistema SAP para identificar o erro interno"
      ];
    }
  } else if (texto.includes('http 404') || texto.includes('not found')) {
    camada = "Comunicação com Service Layer";
    tipoErro = "Comunicação / Infraestrutura";
    explicacao = "Endpoint não encontrado. Pode indicar URL incorreta ou serviço não disponível no Service Layer.";
    possiveisCausas = [
      "URL do endpoint incorreta na configuração da API",
      "Serviço não disponível no Service Layer do SAP",
      "Rota não mapeada corretamente"
    ];
    proximosPassos = [
      "Desenvolvedor: Verificar a URL do endpoint na configuração da API",
      "Consultar documentação do Service Layer para confirmar o endpoint correto",
      "Testar o endpoint diretamente no Service Layer via Postman"
    ];
  } else if (texto.includes('pricing') || texto.includes('condition') || texto.includes('preço') || texto.includes('price')) {
    camada = "Regra de Negócio do SAP";
    tipoErro = "Preço / Condições comerciais";
    explicacao = "Erro relacionado a condições de preço ou precificação. Indica que condições necessárias não estão cadastradas ou não são aplicáveis.";
    possiveisCausas = [
      "Condição de preço não cadastrada no SAP",
      "Condição não aplicável para o material/cliente informado",
      "Data de vigência da condição inválida ou expirada"
    ];
    proximosPassos = [
      "Time funcional: Verificar cadastro de condições na transação VK11/VK12 do SAP",
      "Desenvolvedor: Revisar o payload para confirmar dados de cliente/material",
      "Suporte: Validar regras de precificação e condições aplicáveis"
    ];
  } else if (texto.includes('tax') || texto.includes('tributação') || texto.includes('fiscal') || texto.includes('icms') || texto.includes('ipi')) {
    camada = "Regra de Negócio do SAP";
    tipoErro = "Fiscal / Tributação";
    explicacao = "Erro relacionado a questões fiscais ou tributárias. Pode indicar configuração incorreta de impostos ou dados fiscais faltando.";
    possiveisCausas = [
      "Classificação fiscal não cadastrada ou incorreta",
      "Configuração de impostos incompleta no SAP",
      "Dados fiscais obrigatórios não informados no payload"
    ];
    proximosPassos = [
      "Time funcional: Verificar classificação fiscal e configurações tributárias no SAP",
      "Desenvolvedor: Revisar se todos os dados fiscais obrigatórios estão no payload",
      "Suporte fiscal: Consultar regras tributárias aplicáveis"
    ];
  } else if (texto.includes('status') || texto.includes('processo') || texto.includes('process') || texto.includes('workflow')) {
    camada = "Regra de Negócio do SAP";
    tipoErro = "Processo / Status";
    explicacao = "Erro relacionado a processo ou status. Indica que a operação não pode ser realizada devido ao estado atual do objeto no SAP.";
    possiveisCausas = [
      "Objeto em status que não permite a operação no SAP",
      "Processo de negócio bloqueando a ação solicitada",
      "Workflow ou aprovação pendente"
    ];
    proximosPassos = [
      "Time funcional: Verificar o status atual do objeto no SAP",
      "Desenvolvedor: Revisar a lógica de negócio e regras de status",
      "Suporte: Consultar documentação do processo para entender as regras"
    ];
  } else {
    camada = "Camada não identificada";
    tipoErro = "Erro não identificado";
    explicacao = "Não foi possível identificar automaticamente a natureza do erro com base nas informações fornecidas. É necessária análise manual.";
    possiveisCausas = [
      "Erro não reconhecido pelo sistema de análise básica",
      "Pode ser necessário contexto adicional do log completo"
    ];
    proximosPassos = [
      "Revisar o log completo do erro para obter mais contexto",
      "Consultar documentação técnica e time de suporte",
      "Para análise mais precisa, configure a API OpenAI ou consulte especialista"
    ];
  }

  return {
    camada,
    tipoErro,
    explicacao,
    possiveisCausas,
    proximosPassos
  };
}

app.listen(PORT, () => {
  console.log(`Servidor rodando em http://localhost:${PORT}`);
  if (!process.env.OPENAI_API_KEY) {
    console.log('⚠️  AVISO: OPENAI_API_KEY não configurada. Usando análise básica.');
  }
});

