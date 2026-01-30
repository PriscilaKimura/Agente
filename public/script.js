async function analisarErro() {
    const erroInput = document.getElementById('erro-input');
    const btnAnalisar = document.getElementById('btn-analisar');
    const resultadoSection = document.getElementById('resultado');
    const erroMensagem = document.getElementById('erro-mensagem');
    
    const erroTexto = erroInput.value.trim();
    
    // Validação
    if (!erroTexto) {
        mostrarErro('Por favor, cole um erro ou log para análise.');
        return;
    }
    
    // Esconder resultados anteriores
    resultadoSection.style.display = 'none';
    erroMensagem.style.display = 'none';
    
    // Desabilitar botão e mostrar loading
    btnAnalisar.disabled = true;
    btnAnalisar.querySelector('.btn-text').style.display = 'none';
    btnAnalisar.querySelector('.btn-loader').style.display = 'inline';
    
    try {
        const response = await fetch('/api/analisar-erro', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ erro: erroTexto })
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.erro || 'Erro ao processar a análise');
        }
        
        // Exibir resultados
        exibirResultado(data);
        
    } catch (error) {
        console.error('Erro:', error);
        mostrarErro('Erro ao conectar com o servidor. Verifique se o servidor está rodando.');
    } finally {
        // Reabilitar botão
        btnAnalisar.disabled = false;
        btnAnalisar.querySelector('.btn-text').style.display = 'inline';
        btnAnalisar.querySelector('.btn-loader').style.display = 'none';
    }
}

function exibirResultado(data) {
    const resultadoSection = document.getElementById('resultado');
    const camada = document.getElementById('camada');
    const tipoErro = document.getElementById('tipo-erro');
    const explicacao = document.getElementById('explicacao');
    const causas = document.getElementById('causas');
    const passos = document.getElementById('passos');
    
    // Preencher dados
    camada.textContent = data.camada || 'Camada não identificada';
    tipoErro.textContent = data.tipoErro || 'Erro não identificado';
    explicacao.textContent = data.explicacao || 'Não foi possível gerar uma explicação.';
    
    // Limpar e preencher causas
    causas.innerHTML = '';
    if (Array.isArray(data.possiveisCausas)) {
        data.possiveisCausas.forEach(causa => {
            const li = document.createElement('li');
            li.textContent = causa;
            causas.appendChild(li);
        });
    } else {
        const li = document.createElement('li');
        li.textContent = data.possiveisCausas || 'Causa não identificada';
        causas.appendChild(li);
    }
    
    // Limpar e preencher passos
    passos.innerHTML = '';
    if (Array.isArray(data.proximosPassos)) {
        data.proximosPassos.forEach(passo => {
            const li = document.createElement('li');
            li.textContent = passo;
            passos.appendChild(li);
        });
    } else {
        const li = document.createElement('li');
        li.textContent = data.proximosPassos || 'Verificar logs adicionais';
        passos.appendChild(li);
    }
    
    // Mostrar seção de resultado
    resultadoSection.style.display = 'block';
    
    // Scroll suave para o resultado
    resultadoSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function mostrarErro(mensagem) {
    const erroMensagem = document.getElementById('erro-mensagem');
    erroMensagem.textContent = mensagem;
    erroMensagem.style.display = 'block';
    
    // Scroll para a mensagem de erro
    erroMensagem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function novaAnalise() {
    const erroInput = document.getElementById('erro-input');
    const resultadoSection = document.getElementById('resultado');
    const erroMensagem = document.getElementById('erro-mensagem');
    
    // Limpar campos
    erroInput.value = '';
    resultadoSection.style.display = 'none';
    erroMensagem.style.display = 'none';
    
    // Focar no campo de input
    erroInput.focus();
}

// Permitir análise com Enter (Ctrl+Enter)
document.getElementById('erro-input').addEventListener('keydown', function(e) {
    if (e.ctrlKey && e.key === 'Enter') {
        analisarErro();
    }
});

