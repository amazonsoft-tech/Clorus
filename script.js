document.addEventListener('DOMContentLoaded', () => {
    // Elements
    const loginSection = document.getElementById('loginSection');
    const registerSection = document.getElementById('registerSection');
    const forgotPasswordSection = document.getElementById('forgotPasswordSection');

    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const forgotPasswordForm = document.getElementById('forgotPasswordForm');

    const showRegister = document.getElementById('showRegister');
    const showLogin = document.getElementById('showLogin');
    const backToLogin = document.getElementById('backToLogin');
    const forgotPasswordBtn = document.getElementById('forgotPasswordBtn');
    const backToLoginFromForgot = document.getElementById('backToLoginFromForgot');
    const showLoginFromForgot = document.getElementById('showLoginFromForgot');

    const API_URL = '/api';

    // Helper functions for navigation
    function hideAllSections() {
        [loginSection, registerSection, forgotPasswordSection].forEach(section => {
            if (section) section.classList.add('hidden');
        });
    }

    function showSection(section, form) {
        hideAllSections();
        if (section) {
            section.classList.remove('hidden');
            section.classList.add('fade-in-quick');
        }
        [loginForm, registerForm, forgotPasswordForm].forEach(f => {
            if (f) toggleFormInputs(f, false);
        });
        if (form) toggleFormInputs(form, true);
    }

    function toggleFormInputs(form, enabled) {
        if (!form) return;
        const inputs = form.querySelectorAll('input, button');
        inputs.forEach(input => {
            if (enabled) {
                input.removeAttribute('disabled');
            } else {
                input.setAttribute('disabled', 'disabled');
            }
        });
    }

    // Toggle password visibility
    document.querySelectorAll('.toggle-password').forEach(button => {
        button.addEventListener('click', () => {
            const input = button.previousElementSibling;
            const type = input.getAttribute('type') === 'password' ? 'text' : 'password';
            input.setAttribute('type', type);
            const icon = button.querySelector('i');
            icon.classList.toggle('fa-eye');
            icon.classList.toggle('fa-eye-slash');
        });
    });

    // Navigation Listeners
    if (showRegister) showRegister.addEventListener('click', (e) => { e.preventDefault(); showSection(registerSection, registerForm); });
    if (showLogin) showLogin.addEventListener('click', (e) => { e.preventDefault(); showSection(loginSection, loginForm); });
    if (backToLogin) backToLogin.addEventListener('click', (e) => { e.preventDefault(); showSection(loginSection, loginForm); });
    if (forgotPasswordBtn) forgotPasswordBtn.addEventListener('click', (e) => { e.preventDefault(); showSection(forgotPasswordSection, forgotPasswordForm); });
    if (backToLoginFromForgot) backToLoginFromForgot.addEventListener('click', (e) => { e.preventDefault(); showSection(loginSection, loginForm); });
    if (showLoginFromForgot) showLoginFromForgot.addEventListener('click', (e) => { e.preventDefault(); showSection(loginSection, loginForm); });

    // Initial State
    showSection(loginSection, loginForm);

    // Form Submissions
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('username')?.value;
            const password = document.getElementById('password')?.value;

            handleFormSubmit(loginForm, 'Autenticando...', 'Acessar', async () => {
                try {
                    const response = await fetch(`${API_URL}/login`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email, password })
                    });
                    const data = await response.json();
                    if (response.ok) {
                        showDashboard(data.user);
                    } else {
                        alert(data.error || 'Erro ao fazer login');
                    }
                } catch (error) {
                    console.error('Login Error:', error);
                    alert('Erro ao conectar ao servidor. Mantenha o terminal com "node server.js" aberto.');
                }
            });
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const name = document.getElementById('regName')?.value;
            const email = document.getElementById('regEmail')?.value;
            const password = document.getElementById('regPassword')?.value;
            const confirmPassword = document.getElementById('regConfirmPassword')?.value;

            if (password !== confirmPassword) {
                alert('Senhas diferentes!');
                return;
            }

            handleFormSubmit(registerForm, 'Criando conta...', 'Cadastrar', async () => {
                try {
                    const response = await fetch(`${API_URL}/register`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name, email, password })
                    });
                    const data = await response.json();
                    if (response.ok) {
                        alert('Cadastrado com sucesso!');
                        showSection(loginSection, loginForm);
                    } else {
                        alert(data.error || 'Erro ao cadastrar');
                    }
                } catch (error) {
                    console.error('Register Error:', error);
                    alert('Erro de conexão com o servidor.');
                }
            });
        });
    }

    if (forgotPasswordForm) {
        forgotPasswordForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('forgotEmail')?.value;

            handleFormSubmit(forgotPasswordForm, 'Enviando...', 'Enviar Link', async () => {
                try {
                    const response = await fetch(`${API_URL}/forgot-password`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ email })
                    });
                    const data = await response.json();
                    if (response.ok) {
                        alert('E-mail enviado! Verifique sua caixa de entrada.');
                        showSection(loginSection, loginForm);
                    } else {
                        alert(data.error || 'Erro ao processar');
                    }
                } catch (error) {
                    console.error('Forgot Password Error:', error);
                    alert('Erro de conexão. Verifique se o terminal "node server.js" está rodando.');
                }
            });
        });
    }

    async function handleFormSubmit(form, loadingText, originalText, apiCall) {
        const submitBtn = form.querySelector('.btn-primary');
        if (!submitBtn) return;
        const btnText = submitBtn.querySelector('span');
        const btnIcon = submitBtn.querySelector('i');
        const origIcon = btnIcon?.className;

        submitBtn.disabled = true;
        if (btnText) btnText.textContent = loadingText;
        if (btnIcon) btnIcon.className = 'fa-solid fa-circle-notch fa-spin';

        await apiCall();

        submitBtn.disabled = false;
        if (btnText) btnText.textContent = originalText;
        if (btnIcon) btnIcon.className = origIcon;
    }

    function showDashboard(user) {
        document.querySelector('.login-container').classList.add('hidden');
        const dashboard = document.getElementById('dashboardSection');
        if (dashboard) {
            dashboard.classList.remove('hidden');
            document.getElementById('userName').textContent = user.name;
            initDashboard();
        }
    }

    function initDashboard() {
        const navItems = document.querySelectorAll('.sidebar-nav li');
        navItems.forEach(item => {
            item.onclick = () => {
                navItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                updateContent(item.getAttribute('data-content'));
            };
        });
        document.getElementById('logoutBtn').onclick = () => location.reload();
    }

    function updateContent(id) {
        const contentMap = {
            'gestao-ferramenta': { title: 'Menu Principal', text: 'Bem-vindo à área de Gestão da Ferramenta Clorus.' },
            'gestao-pessoas': { title: 'Gestão de Pessoas', text: 'Módulo de controle de usuários e permissões.' },
            'gestao-financa': { title: 'Gestão Finança', text: 'Controle financeiro e despesas.' },
            'gestao-analises': { title: 'Gestão de Análises', text: 'Processamento de dados e relatórios.' },
            'gestao-acessos': { title: 'Gestão de Acessos', text: 'Segurança e logs.' },
            'gestao-indicadores': { title: 'Gestão de Indicadores', text: 'KPIs em tempo real.' }
        };

        const content = contentMap[id];
        const mainContent = document.getElementById('mainContent');
        if (!mainContent || !content) return;

        mainContent.innerHTML = `
            <div class="welcome-card fade-in-quick">
                <h2>${content.title}</h2>
                <p>${content.text}</p>
                ${id === 'gestao-analises' ? `
                <div class="analysis-grid fade-in-quick">
                    <div class="analysis-card"><h3>Potabilidade de Água<br>Efluentes Domésticos /<br>Industriais</h3></div>
                    <div class="analysis-card"><h3>Emissões Atmosféricas</h3></div>
                </div>` : ''}
            </div>
        `;
    }

    document.addEventListener('mousemove', (e) => {
        const background = document.querySelector('.background-container');
        if (background) {
            const moveX = (e.clientX - window.innerWidth / 2) * 0.01;
            const moveY = (e.clientY - window.innerHeight / 2) * 0.01;
            background.style.transform = `scale(1.1) translate(${moveX}px, ${moveY}px)`;
        }
    });
});
