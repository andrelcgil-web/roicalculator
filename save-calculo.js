// netlify/functions/save-calculo.js
//
// Salva um cálculo (dados do formulário + resultado) associado ao usuário
// autenticado. O isolamento por cliente vem de graça: a chave no Blob store
// sempre começa com o id do usuário logado (context.clientContext.user.sub),
// então um usuário nunca lê ou apaga o cálculo de outro.
const { getStore } = require('@netlify/blobs');

exports.handler = async (event, context) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Método não permitido' }) };
  }

  const user = context.clientContext && context.clientContext.user;
  if (!user) {
    return { statusCode: 401, body: JSON.stringify({ error: 'Não autenticado' }) };
  }

  let payload;
  try {
    payload = JSON.parse(event.body || '{}');
  } catch (err) {
    return { statusCode: 400, body: JSON.stringify({ error: 'JSON inválido' }) };
  }

  const id = payload.id || `calc_${Date.now()}`;
  const registro = {
    id,
    userEmail: user.email,
    criadoEm: payload.criadoEm || new Date().toISOString(),
    cliente: payload.cliente || '',
    aplicacao: payload.aplicacao || '',
    inputs: payload.inputs || {},
    resultado: payload.resultado || {}
  };

  try {
    const store = getStore('calculos-pmp');
    await store.setJSON(`${user.sub}/${id}`, registro);
  } catch (err) {
    return { statusCode: 500, body: JSON.stringify({ error: 'Falha ao salvar', detalhe: String(err) }) };
  }

  return { statusCode: 200, body: JSON.stringify({ ok: true, id }) };
};
