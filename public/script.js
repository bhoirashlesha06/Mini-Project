// Elements - Layout
const landingPage = document.getElementById('landing-page');
const appLayout = document.getElementById('app-layout');
const navLinks = document.querySelectorAll('.nav-links li a');
const viewSections = document.querySelectorAll('.view-section');

// Elements - Data
const totalExpensesDisplay = document.getElementById('totalExpensesDisplay');
const addExpenseForm = document.getElementById('addExpenseForm');
const expensesList = document.getElementById('expensesList');
const profileForm = document.getElementById('profileForm');

// State
let expenses = [];
let income = 0;
let isLoggedIn = !!localStorage.getItem('wealthwise_token');

// API Helper
async function fetchAPI(url, options = {}) {
    const token = localStorage.getItem('wealthwise_token');
    const headers = { ...options.headers };
    
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    
    if (options.body && !headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
        if (typeof options.body !== 'string') {
            options.body = JSON.stringify(options.body);
        }
    }

    try {
        const response = await fetch(url, { ...options, headers });
        if (response.status === 401 || response.status === 403) {
            forceLogout();
            throw new Error('Unauthorized');
        }
        return response;
    } catch (err) {
        console.error('API Error:', err);
        throw err;
    }
}

// App Navigation Logic
async function initData() {
    if (!isLoggedIn) {
        expenses = [];
        income = 0;
        renderApp();
        return;
    }
    
    try {
        // Fetch Profile
        const profileRes = await fetchAPI('/api/profile');
        if (profileRes.ok) {
            const data = await profileRes.json();
            income = data.user.income || 0;
            const profileIncomeInput = document.getElementById('profileIncome');
            if (profileIncomeInput) profileIncomeInput.value = income || '';
        }
        
        // Fetch Expenses
        const expensesRes = await fetchAPI('/api/expenses');
        if (expensesRes.ok) {
            const data = await expensesRes.json();
            expenses = data.expenses || [];
        }
    } catch (e) {
        console.error('Failed to init data', e);
    }
    
    renderApp();
}

function startApp() {
    landingPage.classList.add('hidden');
    appLayout.classList.remove('hidden');
    initData();
}

// Sidebar View Switching
navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
        e.preventDefault();
        document.querySelectorAll('.nav-links li').forEach(li => li.classList.remove('active'));
        link.parentElement.classList.add('active');

        viewSections.forEach(section => section.classList.add('hidden'));
        
        const targetViewId = link.getAttribute('data-view');
        document.getElementById(targetViewId).classList.remove('hidden');

        if (targetViewId === 'view-profile') {
            checkAuthView();
        }
    });
});

// Auth Logic
let isSignUpMode = false;
const authContainer = document.getElementById('auth-container');
const profileDetailsContainer = document.getElementById('profile-details-container');
const authForm = document.getElementById('authForm');
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const authSubmitBtn = document.getElementById('authSubmitBtn');
const authToggleText = document.getElementById('authToggleText');
const authToggleLink = document.getElementById('authToggleLink');

function checkAuthView() {
    if (isLoggedIn) {
        if(authContainer) authContainer.classList.add('hidden');
        if(profileDetailsContainer) profileDetailsContainer.classList.remove('hidden');
    } else {
        if(authContainer) authContainer.classList.remove('hidden');
        if(profileDetailsContainer) profileDetailsContainer.classList.add('hidden');
    }
}

if(authToggleLink) {
    authToggleLink.addEventListener('click', (e) => {
        e.preventDefault();
        isSignUpMode = !isSignUpMode;
        if(isSignUpMode) {
            authTitle.innerText = 'Sign Up';
            authSubtitle.innerText = 'Create an account to get started.';
            authSubmitBtn.innerText = 'Sign Up';
            authToggleText.innerText = 'Already have an account?';
            authToggleLink.innerText = 'Log In';
        } else {
            authTitle.innerText = 'Log In';
            authSubtitle.innerText = 'Welcome back! Please enter your details.';
            authSubmitBtn.innerText = 'Log In';
            authToggleText.innerText = "Don't have an account?";
            authToggleLink.innerText = 'Sign Up';
        }
    });
}

if(authForm) {
    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const email = document.getElementById('authEmail').value;
        const password = document.getElementById('authPassword').value;
        const endpoint = isSignUpMode ? '/api/auth/signup' : '/api/auth/login';
        
        try {
            authSubmitBtn.innerText = 'Loading...';
            const res = await fetchAPI(endpoint, {
                method: 'POST',
                body: { email, password }
            });
            const data = await res.json();
            
            if (res.ok) {
                localStorage.setItem('wealthwise_token', data.token);
                isLoggedIn = true;
                await initData();
                checkAuthView();
            } else {
                alert(data.error || 'Authentication failed');
            }
        } catch (err) {
            alert('Something went wrong. Please try again.');
        } finally {
            authSubmitBtn.innerText = isSignUpMode ? 'Sign Up' : 'Log In';
        }
    });
}

function forceLogout() {
    isLoggedIn = false;
    localStorage.removeItem('wealthwise_token');
    expenses = [];
    income = 0;
    
    // Redirect to home page
    const homeLink = document.querySelector('[data-view="view-home"]');
    if (homeLink) homeLink.click();
    
    checkAuthView();
}

function logoutApp() {
    forceLogout();
}

// Profile Form
if(profileForm) {
    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newIncome = parseFloat(document.getElementById('profileIncome').value) || 0;
        
        try {
            const res = await fetchAPI('/api/profile', {
                method: 'POST',
                body: { income: newIncome }
            });
            if(res.ok) {
                income = newIncome;
                renderApp();
                // Redirect to expenses view
                const expensesLink = document.querySelector('[data-view="view-expenses"]');
                if(expensesLink) expensesLink.click();
            } else {
                alert('Failed to save profile');
            }
        } catch(err) {
            console.error(err);
        }
    });
}

// Expense Logic
if(addExpenseForm) {
    const todayStr = new Date().toISOString().split('T')[0];
    document.getElementById('expenseDate').value = todayStr;

    addExpenseForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if(!isLoggedIn) {
            alert('Please login to add expenses');
            return;
        }

        const amount = parseFloat(document.getElementById('amount').value);
        const category = document.getElementById('category').value;
        const description = document.getElementById('description').value || '';
        const dateInput = document.getElementById('expenseDate').value;
        const date = dateInput ? dateInput : new Date().toISOString().split('T')[0];

        if (isNaN(amount) || amount <= 0 || !category || !date) {
            alert('Please provide valid inputs');
            return;
        }

        try {
            const submitBtn = addExpenseForm.querySelector('button[type="submit"]');
            submitBtn.innerText = 'Adding...';
            
            const res = await fetchAPI('/api/expenses', {
                method: 'POST',
                body: { amount, category, description, date }
            });
            
            if (res.ok) {
                const data = await res.json();
                expenses.push(data.expense);
                
                // Reset form
                document.getElementById('amount').value = '';
                document.getElementById('description').value = '';
                renderApp();
            } else {
                alert('Failed to add expense');
            }
            submitBtn.innerText = '+ Add';
        } catch (err) {
            console.error(err);
        }
    });
}

function renderExpenses() {
    if(!expensesList) return;
    expensesList.innerHTML = '';
    
    if (expenses.length === 0) {
        expensesList.innerHTML = '<div class="empty-expenses-state">No expenses yet. Start adding above!</div>';
        return;
    }

    const sorted = [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));

    sorted.forEach(expense => {
        const item = document.createElement('div');
        item.classList.add('expense-item');

        const dateFormatted = new Date(expense.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

        item.innerHTML = `
            <div class="expense-info">
                <div class="expense-details">
                    <h4>${expense.category} ${expense.description ? `<span style="font-weight:normal;color:var(--text-secondary)">- ${expense.description}</span>` : ''}</h4>
                    <p>${dateFormatted}</p>
                </div>
            </div>
            <div style="display: flex; align-items: center; gap: 1rem;">
                <div class="expense-amount">₹${expense.amount.toFixed(2)}</div>
                <button onclick="removeExpense(${expense.id})" style="background:none;border:none;color:var(--text-secondary);cursor:pointer;">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        `;
        expensesList.appendChild(item);
    });
}

window.removeExpense = async function(id) {
    if (!confirm('Are you sure you want to delete this expense?')) return;
    
    try {
        const res = await fetchAPI(`/api/expenses/${id}`, {
            method: 'DELETE'
        });
        if (res.ok) {
            expenses = expenses.filter(expense => expense.id !== id);
            renderApp();
        } else {
            alert('Failed to delete expense');
        }
    } catch(err) {
        console.error(err);
    }
}

function getCurrentMonthExpenses() {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    return expenses.filter(e => {
        const d = new Date(e.date);
        return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    });
}

function updateTotal() {
    if(!totalExpensesDisplay) return;
    const currentExpenses = getCurrentMonthExpenses();
    const total = currentExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    totalExpensesDisplay.innerText = `₹${total.toFixed(2)}`;
}

// Analytics and Charts Logic (Unchanged core logic)
let donutChartInst = null;
let barChartInst = null;

function renderCharts() {
    const ctxDonut = document.getElementById('expenseDonutChart');
    const ctxBar = document.getElementById('categoryBarChart');

    if(!ctxDonut || !ctxBar) return;

    const currentExpenses = getCurrentMonthExpenses();

    const categoryTotals = {};
    currentExpenses.forEach(e => {
        categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount;
    });

    const labels = Object.keys(categoryTotals);
    const data = Object.values(categoryTotals);
    const colors = ['#ef4444', '#38bdf8', '#eab308', '#d946ef', '#22c55e', '#64748b', '#f97316'];

    if(donutChartInst) donutChartInst.destroy();
    donutChartInst = new Chart(ctxDonut, {
        type: 'doughnut',
        data: { labels: labels, datasets: [{ data: data, backgroundColor: colors, borderWidth: 2, borderColor: '#ffffff' }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } }
    });

    if(barChartInst) barChartInst.destroy();
    barChartInst = new Chart(ctxBar, {
        type: 'bar',
        data: { labels: labels, datasets: [{ label: 'Spending (₹)', data: data, backgroundColor: '#38bdf8', borderRadius: 4 }] },
        options: { responsive: true, maintainAspectRatio: false, indexAxis: 'y', plugins: { legend: { display: false } }, scales: { x: { grid: { color: '#f1f5f9' } }, y: { grid: { display: false } } } }
    });

    const totalExpenses = currentExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const savings = income - totalExpenses;
    const savingsPercent = income > 0 ? ((savings / income) * 100).toFixed(1) : 0;

    const dashIncome = document.getElementById('dashIncome');
    if(dashIncome) {
        dashIncome.innerText = `₹${income.toLocaleString()}`;
        document.getElementById('dashExpenses').innerText = `₹${totalExpenses.toLocaleString()}`;
        document.getElementById('dashSavings').innerText = `₹${savings.toLocaleString()}`;
        document.getElementById('dashSavingsPercent').innerText = `${savingsPercent}%`;
    }
}

function renderAnalysis() {
    const elPersonality = document.getElementById('analysisPersonality');
    if(!elPersonality) return;

    const currentExpenses = getCurrentMonthExpenses();
    const totalExpenses = currentExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const savings = income - totalExpenses;
    const savingsRate = income > 0 ? (savings / income) * 100 : 0;

    const categoryTotals = {};
    currentExpenses.forEach(e => { categoryTotals[e.category] = (categoryTotals[e.category] || 0) + e.amount; });
    
    let maxCategory = 'N/A';
    let maxAmount = 0;
    for (const [cat, amt] of Object.entries(categoryTotals)) {
        if (amt > maxAmount) {
            maxAmount = amt;
            maxCategory = cat;
        }
    }
    const maxPercent = totalExpenses > 0 ? Math.round((maxAmount / totalExpenses) * 100) : 0;

    const categoryEmojis = { 'Food': '🍕', 'Rent': '🏠', 'Travel': '✈️', 'Bills': '🧾', 'Shopping': '🛍️', 'Entertainment': '🎮', 'Others': '📦' };
    const catDisplay = maxCategory !== 'N/A' ? `${categoryEmojis[maxCategory] || ''} ${maxCategory}` : 'None';

    let personality = "Balanced", icon = "⚖️", desc = "You have a balanced approach to spending and saving.", tips = ["You're doing well, but try to increase your savings rate to 20%.", "Review your top spending category to see if there are easy cuts.", "Ensure you have an emergency fund built up."], savingsDesc = "Good, keep aiming higher.", savingsDescClass = "success-text";

    if (savingsRate >= 20) {
        personality = "Saver"; icon = "🏆"; desc = "You're great at saving! You consistently keep a significant portion of your income.";
        tips = ["Excellent saving habits! Consider investing your surplus.", "Diversify investments across SIP, FD, and mutual funds.", "Build an emergency fund of 6 months' expenses if you haven't already."];
        savingsDesc = "Excellent! Above recommended 20%"; savingsDescClass = "success-text";
    } else if (savingsRate < 5) {
        personality = "Spender"; icon = "💸"; desc = "You are spending most of your income. It's time to build a tight budget.";
        tips = ["Track every expense to find where your money is leaking.", "Apply the 50/30/20 rule to manage your budget better.", "Avoid taking on new debt and focus on paying existing dues."];
        savingsDesc = "Warning! Your savings rate is very low."; savingsDescClass = "danger-text";
    }

    document.getElementById('analysisIcon').innerText = icon;
    elPersonality.innerText = personality;
    document.getElementById('analysisDesc').innerText = desc;
    document.getElementById('analysisSavingsRate').innerText = `${savingsRate.toFixed(1)}%`;
    const elSavingsRateDesc = document.getElementById('analysisSavingsRateDesc');
    elSavingsRateDesc.innerText = savingsDesc; elSavingsRateDesc.className = `mt-2 ${savingsDescClass}`;
    document.getElementById('analysisTopSpending').innerText = catDisplay;
    document.getElementById('analysisTopSpendingDesc').innerText = `₹${maxAmount.toLocaleString()} (${maxPercent}% of expenses)`;
    document.getElementById('analysisMonthlySavings').innerText = `₹${savings.toLocaleString()}`;
    
    const elMonthlyDesc = document.getElementById('analysisMonthlySavingsDesc');
    if (savings > 0) { elMonthlyDesc.innerText = "You're saving money each month!"; elMonthlyDesc.className = "mt-2 success-text"; } 
    else { elMonthlyDesc.innerText = "You're spending more than you earn!"; elMonthlyDesc.className = "mt-2 danger-text"; }

    document.getElementById('analysisTipsList').innerHTML = tips.map(t => `<li>${t}</li>`).join('');
}

function renderInvestments() {
    const currentExpenses = getCurrentMonthExpenses();
    const totalExpenses = currentExpenses.reduce((acc, curr) => acc + curr.amount, 0);
    const monthlySavings = income - totalExpenses;
    const savingsRate = income > 0 ? (monthlySavings / income) * 100 : 0;
    
    let savingsTier = "low";
    let tierName = "Foundation Plan";
    let tierIcon = "🏗️";
    
    if (monthlySavings >= 500000) {
        savingsTier = "high";
        tierName = "Premium Plan";
        tierIcon = "💎";
    } else if (monthlySavings >= 50000) {
        savingsTier = "medium";
        tierName = "Growth Plan";
        tierIcon = "📈";
    }
    
    let personality = "balanced";
    if (savingsRate >= 20) personality = "saver";
    else if (savingsRate < 5) personality = "spender";

    let recommendedAmount = 0, recList = [];
    let bannerText = "";

    if (savingsTier === "low") {
        recommendedAmount = Math.max(monthlySavings * 0.5, 1000);
        bannerText = `Save carefully and keep your money safe before you invest.`;
        
        if (personality === "saver") {
            recList = [
                { title: "Emergency Fund", desc: `Keep about ₹${(monthlySavings * 3).toLocaleString()} in an emergency account first.`, risk: "Safe", icon: "fa-piggy-bank" },
                { title: "Small Fixed Deposit", desc: "Put a little money in a bank FD for safe returns.", risk: "Safe", icon: "fa-shield-halved" },
                { title: "Recurring Savings", desc: "Save ₹2,000-5,000 each month automatically.", risk: "Safe", icon: "fa-clock-rotate-left" }
            ];
        } else if (personality === "balanced") {
            recList = [
                { title: "Emergency Savings", desc: `Aim to save ₹${(monthlySavings * 4).toLocaleString()} for emergencies.`, risk: "Safe", icon: "fa-piggy-bank" },
                { title: "Start SIP", desc: "Begin with a small SIP of ₹1,000-2,000 per month.", risk: "Low", icon: "fa-arrow-trend-up" },
                { title: "Keep Some Fixed", desc: "Put the rest in a fixed savings plan for stability.", risk: "Safe", icon: "fa-shield-halved" }
            ];
        } else {
            recList = [
                { title: "Build Emergency Savings", desc: `Try to save about ₹${(monthlySavings * 5).toLocaleString()} first.`, risk: "Safe", icon: "fa-piggy-bank" },
                { title: "Use a Savings Account", desc: "Keep your money easy to reach until you need it.", risk: "Safe", icon: "fa-bank" },
                { title: "Reduce Spending", desc: "Spend less and save more before investing heavily.", risk: "Important", icon: "fa-chart-line" }
            ];
        }
    } else if (savingsTier === "medium") {
        recommendedAmount = monthlySavings * 0.4;
        bannerText = `You have good savings. Use a mix of safe and growth options.`;
        
        if (personality === "saver") {
            recList = [
                { title: "Monthly SIP", desc: `Invest about ₹${Math.round(monthlySavings * 0.25).toLocaleString()}/month in mutual funds.`, risk: "Moderate", icon: "fa-arrow-trend-up" },
                { title: "Bank Fixed Deposit", desc: "Keep some money in FD for reliable returns.", risk: "Safe", icon: "fa-shield-halved" },
                { title: "Gold Savings", desc: "Put a little into gold or bonds for balance.", risk: "Moderate", icon: "fa-coins" }
            ];
        } else if (personality === "balanced") {
            recList = [
                { title: "Balanced Mix", desc: `Split money between SIPs, FD, and gold.`, risk: "Moderate", icon: "fa-chart-pie" },
                { title: "Regular Deposit", desc: "Use RD or FD for steady savings.", risk: "Safe", icon: "fa-shield-halved" },
                { title: "Gold Investment", desc: "Save a small amount each month in gold.", risk: "Moderate", icon: "fa-coins" }
            ];
        } else {
            recList = [
                { title: "Emergency Fund First", desc: `Keep about ₹${(monthlySavings * 6).toLocaleString()} for safety.`, risk: "Safe", icon: "fa-piggy-bank" },
                { title: "Safe FD", desc: `Put ₹${Math.round(monthlySavings * 0.3).toLocaleString()} in a fixed deposit.`, risk: "Safe", icon: "fa-shield-halved" },
                { title: "Small SIP", desc: "Start with a small monthly SIP to grow steadily.", risk: "Low", icon: "fa-arrow-trend-up" }
            ];
        }
    } else {
        recommendedAmount = monthlySavings * 0.5;
        bannerText = `You can invest more and still keep a strong safety net.`;
        
        if (personality === "saver") {
            recList = [
                { title: "Stocks or Growth Funds", desc: `Invest about ₹${Math.round(monthlySavings * 0.3).toLocaleString()} in growth options.`, risk: "Higher", icon: "fa-arrow-trend-up" },
                { title: "Bigger SIP", desc: `Put ₹${Math.round(monthlySavings * 0.2).toLocaleString()}/month into good SIPs.`, risk: "Moderate", icon: "fa-bolt" },
                { title: "Property or REITs", desc: "Consider safer long-term assets like property funds.", risk: "Moderate", icon: "fa-building" },
                { title: "Small Alternate", desc: "Keep a small amount for high-potential investments.", risk: "Higher", icon: "fa-coins" }
            ];
        } else if (personality === "balanced") {
            recList = [
                { title: "Mix of Assets", desc: "Use stocks, FDs, gold, and safe options together.", risk: "Moderate", icon: "fa-chart-pie" },
                { title: "Tax Saver", desc: `Use ₹${Math.round(monthlySavings * 0.15).toLocaleString()}/month in tax-saving funds.`, risk: "Low", icon: "fa-money-bill" },
                { title: "Global Investing", desc: "Put a small amount into international stocks or funds.", risk: "Moderate", icon: "fa-globe" },
                { title: "Plan with Advisor", desc: "Talk to an expert if you want a smart plan.", risk: "Advice", icon: "fa-handshake" }
            ];
        } else {
            recList = [
                { title: "Safe Emergency Fund", desc: `Keep about ₹${(monthlySavings * 4).toLocaleString()} in easy savings.`, risk: "Safe", icon: "fa-piggy-bank" },
                { title: "Balanced Savings", desc: `Use SIP and FD together for steady growth.`, risk: "Moderate", icon: "fa-chart-pie" },
                { title: "Real Estate", desc: "Consider property or safe long-term assets.", risk: "Moderate", icon: "fa-building" },
                { title: "Get Advice", desc: "Talk to a financial expert if you have a lot to invest.", risk: "Advice", icon: "fa-handshake" }
            ];
        }
    }

    const recAmountStr = `₹${Math.max(0, recommendedAmount).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
    const bannerEl = document.getElementById('investAmountText');
    if(!bannerEl) return;
    
    const tierBadge = `<span style="font-size: 0.8rem; background: rgba(28,196,139,0.2); padding: 4px 12px; border-radius: 20px; color: var(--color-primary); margin-right: 8px;">${tierIcon} ${tierName}</span>`;
    
    bannerEl.innerText = recAmountStr;
    const investSubText = document.getElementById('investSubText');
    if (!investSubText) return;
    if (monthlySavings <= 0) {
        investSubText.innerText = 'You are currently overspending! Focus on controlling expenses first.';
    } else {
        investSubText.innerHTML = `${tierBadge}${bannerText}`;
    }

    document.getElementById('investRecommendationsList').innerHTML = recList.map(item => `
        <div class="invest-card">
            <div class="invest-card-left">
                <div class="invest-icon"><i class="fa-solid ${item.icon}"></i></div>
                <div class="invest-details">
                    <h4>${item.title}</h4>
                    <p class="text-secondary" style="font-size:0.85rem">${item.desc}</p>
                </div>
            </div>
            <div class="invest-risk-badge">${item.risk}</div>
        </div>
    `).join('');
}

function renderApp() {
    renderExpenses();
    updateTotal();
    renderCharts();
    renderAnalysis();
    renderInvestments();
    renderCalendar();
}

let simulateChartInst = null;
let simYears = 5;

// Investment Types with Exact Return Rates
const investmentTypes = {
    sip: { name: 'SIP (Systematic Investment Plan)', rate: 12, min: 7, max: 20, description: 'Mutual Funds via SIP - 7% to 20%+' },
    mutualfund: { name: 'Mutual Funds', rate: 11, min: 7, max: 14, description: 'Overall returns 7% to 14% average (can go 20%+)' },
    fixeddeposit: { name: 'Fixed Deposits', rate: 7, min: 6.5, max: 7.5, description: 'Fixed returns 6.5% to 7.5%' },
    recurringdeposit: { name: 'Recurring Deposits', rate: 6.5, min: 6, max: 7.5, description: 'Fixed returns 6% to 7.5%' },
    insurance: { name: 'Insurance Plans (LIC/ULIP)', rate: 5, min: 4, max: 8, description: 'Returns 4% to 8% (often lower net)' },
    gold: { name: 'Gold / Bonds', rate: 10, min: 7, max: 15, description: 'Gold 7% to 15%, Bonds 7% to 8%' },
    stockmarket: { name: 'Stock Market (Direct Equity)', rate: 12, min: 10, max: 25, description: 'Long-term avg 10% to 15% (can be negative or 25%+)' }
};

function initSimulationUI() {
    const btnDurations = document.querySelectorAll('.btn-duration');
    const inputMonthly = document.getElementById('simMonthly');
    const inputReturn = document.getElementById('simReturn');
    const labelReturn = document.getElementById('simReturnLabel');
    const investmentTypeDropdown = document.getElementById('simInvestmentType');

    if(!inputMonthly) return;

    // Handle Duration Buttons
    btnDurations.forEach(btn => {
        btn.addEventListener('click', (e) => {
            btnDurations.forEach(b => b.classList.remove('active'));
            e.target.classList.add('active');
            simYears = parseInt(e.target.getAttribute('data-years'));
            updateSimulation();
        });
    });

    // Handle Investment Type Change
    investmentTypeDropdown.addEventListener('change', (e) => {
        const selectedType = e.target.value;
        const investmentData = investmentTypes[selectedType];
        
        // Update return rate slider min/max and value
        inputReturn.min = investmentData.min;
        inputReturn.max = investmentData.max;
        inputReturn.value = investmentData.rate;
        
        labelReturn.innerText = `Expected Annual Return: ${investmentData.rate}%`;
        updateSimulation();
    });

    inputMonthly.addEventListener('input', updateSimulation);
    inputReturn.addEventListener('input', (e) => {
        labelReturn.innerText = `Expected Annual Return: ${e.target.value}%`;
        updateSimulation();
    });

    updateSimulation();
}

function updateSimulation() {
    const P = parseFloat(document.getElementById('simMonthly').value) || 0;
    const r = parseFloat(document.getElementById('simReturn').value) || 0;
    const t = simYears;

    const i = (r / 12) / 100;
    const n = t * 12;

    const ctx = document.getElementById('simulateLineChart');
    if(!ctx) return;

    let totalInvested = P * n;
    let estimatedValue = P * n; 

    if(i > 0) estimatedValue = P * ((Math.pow(1 + i, n) - 1) / i) * (1 + i);
    
    const growthAmount = estimatedValue - totalInvested;
    const growthPercent = totalInvested > 0 ? (growthAmount / totalInvested) * 100 : 0;

    document.getElementById('simTotalInvested').innerText = `₹${Math.round(totalInvested).toLocaleString('en-IN')}`;
    document.getElementById('simEstimatedValue').innerText = `₹${Math.round(estimatedValue).toLocaleString('en-IN')}`;
    document.getElementById('simGrowthAmount').innerText = `₹${Math.round(growthAmount).toLocaleString('en-IN')}`;
    document.getElementById('simGrowthPercent').innerText = `+${growthPercent.toFixed(1)}%`;

    const labels = [], investedData = [], valueData = [];
    const pointsCount = Math.min(n, 60), step = Math.ceil(n / pointsCount) || 1;

    for (let month = 0; month <= n; month += step) {
        labels.push(`${month}mo`);
        const currentInvested = P * month;
        let currentValue = currentInvested;
        if(i > 0 && month > 0) currentValue = P * ((Math.pow(1 + i, month) - 1) / i) * (1 + i);
        investedData.push(Math.round(currentInvested));
        valueData.push(Math.round(currentValue));
    }
    
    if (labels[labels.length - 1] !== `${n}mo`) {
        labels.push(`${n}mo`); investedData.push(Math.round(totalInvested)); valueData.push(Math.round(estimatedValue));
    }

    if(simulateChartInst) simulateChartInst.destroy();
    
    simulateChartInst = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [
                { label: 'Invested', data: investedData, borderColor: '#38bdf8', backgroundColor: 'rgba(56, 189, 248, 0.1)', borderWidth: 2, fill: true, tension: 0.1, pointRadius: 0, pointHoverRadius: 4 },
                { label: 'Value', data: valueData, borderColor: '#20c997', backgroundColor: 'rgba(32, 201, 151, 0.1)', borderWidth: 2, fill: '-1', tension: 0.1, pointRadius: 0, pointHoverRadius: 4 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
            plugins: {
                legend: { position: 'bottom' },
                tooltip: { callbacks: { label: function(context) { let l = context.dataset.label || ''; if(l) l += ' : '; if(context.parsed.y !== null) l += '₹' + context.parsed.y.toLocaleString('en-IN'); return l; } } }
            },
            scales: { x: { grid: { display: false } }, y: { grid: { color: '#f1f5f9' }, ticks: { callback: function(value) { if(value >= 1000) return '₹' + (value/1000) + 'k'; return '₹' + value; } } } }
        }
    });
}

// Calendar View Logic
let calendarCurrentDate = new Date();

function renderCalendar() {
    const year = calendarCurrentDate.getFullYear();
    const month = calendarCurrentDate.getMonth();
    
    // Update header
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 
                       'July', 'August', 'September', 'October', 'November', 'December'];
    document.getElementById('calendarMonthYear').innerText = `${monthNames[month]} ${year}`;
    
    // Get first day of month and number of days
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    
    const calendarGrid = document.getElementById('calendarGrid');
    calendarGrid.innerHTML = '';
    
    // Group expenses by date
    const expensesByDate = {};
    expenses.forEach(expense => {
        const expDate = expense.date; // YYYY-MM-DD format
        if (!expensesByDate[expDate]) {
            expensesByDate[expDate] = [];
        }
        expensesByDate[expDate].push(expense);
    });
    
    // Previous month days
    for (let i = firstDay - 1; i >= 0; i--) {
        const day = daysInPrevMonth - i;
        const dayEl = createCalendarDayElement(day, true, null, expensesByDate);
        calendarGrid.appendChild(dayEl);
    }
    
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const dayEl = createCalendarDayElement(day, false, dateStr, expensesByDate);
        calendarGrid.appendChild(dayEl);
    }
    
    // Next month days
    const totalCells = calendarGrid.children.length;
    const remainingCells = 42 - totalCells; // 6 rows * 7 days
    for (let day = 1; day <= remainingCells; day++) {
        const dayEl = createCalendarDayElement(day, true, null, expensesByDate);
        calendarGrid.appendChild(dayEl);
    }
}

function createCalendarDayElement(day, isOtherMonth, dateStr, expensesByDate) {
    const dayEl = document.createElement('div');
    dayEl.classList.add('calendar-day');
    
    if (isOtherMonth) {
        dayEl.classList.add('other-month');
    }
    
    const hasExpense = dateStr && expensesByDate[dateStr] && expensesByDate[dateStr].length > 0;
    if (hasExpense) {
        dayEl.classList.add('has-expense');
    }
    
    const dayNumber = document.createElement('div');
    dayNumber.classList.add('day-number');
    dayNumber.innerText = day;
    dayEl.appendChild(dayNumber);
    
    if (hasExpense) {
        const indicator = document.createElement('div');
        indicator.classList.add('expense-indicator');
        dayEl.appendChild(indicator);
    }
    
    if (!isOtherMonth && dateStr) {
        dayEl.addEventListener('click', () => {
            // Remove previous selection
            document.querySelectorAll('.calendar-day.selected').forEach(el => {
                el.classList.remove('selected');
            });
            
            // Add selection to clicked day
            dayEl.classList.add('selected');
            
            // Show transactions for this date
            showTransactionsForDate(dateStr, expensesByDate);
        });
    }
    
    return dayEl;
}

function showTransactionsForDate(dateStr, expensesByDate) {
    const selectedDateTitle = document.getElementById('selectedDateTitle');
    const dateTransactionsContainer = document.getElementById('dateTransactionsContainer');
    
    const date = new Date(dateStr);
    const dateFormatted = date.toLocaleDateString('en-IN', { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
    });
    
    selectedDateTitle.innerText = `Transactions on ${dateFormatted}`;
    
    const transactions = expensesByDate[dateStr] || [];
    
    if (transactions.length === 0) {
        dateTransactionsContainer.innerHTML = '<p class="text-secondary">No transactions on this date</p>';
        return;
    }
    
    const categoryEmojis = { 
        'Food': '🍕', 'Rent': '🏠', 'Travel': '✈️', 'Bills': '🧾', 
        'Shopping': '🛍️', 'Entertainment': '🎮', 'Others': '📦' 
    };
    
    dateTransactionsContainer.innerHTML = transactions.map(transaction => `
        <div class="transaction-item">
            <div class="transaction-item-info">
                <h4>${categoryEmojis[transaction.category] || ''} ${transaction.category}</h4>
                <p>${transaction.description || 'No description'}</p>
            </div>
            <div class="transaction-item-amount">₹${transaction.amount.toFixed(2)}</div>
        </div>
    `).join('');
}

window.previousMonth = function() {
    calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() - 1);
    renderCalendar();
};

window.nextMonth = function() {
    calendarCurrentDate.setMonth(calendarCurrentDate.getMonth() + 1);
    renderCalendar();
};

function addChatMessage(text, sender) {
    const chatMessages = document.getElementById('chatMessages');
    if (!chatMessages) return;
    const messageEl = document.createElement('div');
    messageEl.className = `chat-message ${sender}`;
    messageEl.innerText = text;
    chatMessages.appendChild(messageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function generateChatResponse(userText) {
    const totalExpenses = expenses.reduce((acc, curr) => acc + curr.amount, 0);
    const monthlySavings = income - totalExpenses;
    const savingsRate = income > 0 ? (monthlySavings / income) * 100 : 0;
    const lowerText = userText.trim().toLowerCase();
    const categoryNames = ['food', 'rent', 'travel', 'bills', 'shopping', 'entertainment', 'others'];

    const formatCurrency = (value) => `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const getCategoryTotal = (name) => expenses
        .filter(exp => exp.category.toLowerCase() === name)
        .reduce((sum, exp) => sum + exp.amount, 0);
    const topCategory = () => {
        if (!expenses.length) return null;
        const totals = categoryNames.map(cat => ({
            category: cat,
            total: getCategoryTotal(cat)
        }));
        totals.sort((a, b) => b.total - a.total);
        return totals[0].total > 0 ? totals[0] : null;
    };

    const contains = (phrases) => phrases.some(phrase => lowerText.includes(phrase));
    const isSavingsAmountRequest = /\b(current savings|saving amount|how much.*save|how much.*saved|how much.*saving|exact amount|amount.*saving|what.*savings|my savings is|current savings amount|exact savings)\b/.test(lowerText)
        || contains(['tell me exact', 'exact amount', 'exact savings', 'current savings', 'exactly how much']);
    const isSavingsAdviceRequest = (contains(['how can i save', 'saving tips', 'save money', 'saving money', 'ways to save', 'advice on saving', 'how to save', 'saving advice', 'effective saving'])
        || /\b(save more|reduce spending|cut costs|budget|reduce expenses|spend less)\b/.test(lowerText))
        && !isSavingsAmountRequest;
    const isExpenseCategoryRequest = /\b(food|rent|travel|bills|shopping|entertainment|others)\b/.test(lowerText) && /\b(spend|spent|expense|expenses|how much|amount)\b/.test(lowerText);

    if (/\b(hi|hello|hey|good morning|good evening|good afternoon)\b/.test(lowerText)) {
        return 'Hello! I am your finance assistant. Ask me about your income, expenses, savings, or investment options.';
    }
    if (/\b(help|what can i ask|options|commands|suggestions|how do i use)\b/.test(lowerText)) {
        return 'Ask me about your income, savings, expenses, investments, budget planning, or your biggest spending categories.';
    }
    if (/\b(income|earning|earned|salary)\b/.test(lowerText)) {
        if (income <= 0) return 'Please enter your monthly income in the Profile section so I can answer income questions.';
        return `Your monthly income is ${formatCurrency(income)}.`;
    }
    if (isSavingsAmountRequest) {
        if (income <= 0) return 'Please set your monthly income first in the Profile section so I can calculate your savings.';
        if (monthlySavings >= 0) {
            return `Your current savings this month are ${formatCurrency(monthlySavings)}, which is ${savingsRate.toFixed(1)}% of your income.`;
        }
        return `Your expenses exceed your income by ${formatCurrency(Math.abs(monthlySavings))}. Try reducing costs or increasing income to save.`;
    }
    if (isExpenseCategoryRequest) {
        const match = lowerText.match(/\b(food|rent|travel|bills|shopping|entertainment|others)\b/);
        if (match) {
            const category = match[1];
            const totalByCat = getCategoryTotal(category);
            return totalByCat > 0
                ? `You have spent ${formatCurrency(totalByCat)} on ${category}.`
                : `You have not recorded any ${category} expenses yet.`;
        }
    }
    if (/\b(expense|spent|spend|expenses|spending)\b/.test(lowerText)) {
        if (!expenses.length) return 'No expenses are recorded yet. Add your first expense in the Expenses section.';
        if (/\b(top|highest|largest|most)\b/.test(lowerText) || /\b(which.*spent.*most|biggest expense)\b/.test(lowerText)) {
            const top = topCategory();
            return top ? `Your biggest expense category is ${top.category} with ${formatCurrency(top.total)} spent.` : 'No expenses have been recorded yet.';
        }
        return `Your total expenses are ${formatCurrency(totalExpenses)}. Review your categories to identify where you spend the most.`;
    }
    if (isSavingsAdviceRequest) {
        if (income <= 0) {
            return 'Enter your monthly income first in Profile, then record expenses so I can help create a savings plan.';
        }
        if (monthlySavings <= 0) {
            return 'To save more, set a budget, cut non-essential spending, and automate a monthly transfer into savings.';
        }
        return 'You are in a healthy savings position. Keep it up by automating savings, reducing unnecessary costs, and following a simple budget rule.';
    }
    if (/\b(invest|investment|investing|mutual fund|sip|fd|fixed deposit|gold|stock|market|portfolio)\b/.test(lowerText)) {
        if (monthlySavings <= 0) {
            return 'Improve savings first by reducing expenses or increasing income, then invest a small amount consistently.';
        }
        if (monthlySavings < 50000) {
            return `With ${formatCurrency(monthlySavings)} available, start with low-risk options like recurring deposits or a small SIP.`;
        }
        if (monthlySavings < 200000) {
            return `You can split savings between SIPs, fixed deposits, and gold. Try investing around ${formatCurrency(Math.round(monthlySavings * 0.4))} per month.`;
        }
        return `You have strong savings. A balanced mix of SIP, FD, and equity funds is a good option while keeping an emergency reserve.`;
    }
    if (/\b(budget|limit|budgeting|afford|affordable|plan)\b/.test(lowerText)) {
        if (income <= 0) return 'Please enter your monthly income first so I can help you set a budget.';
        return `A healthy budget keeps expenses below ${formatCurrency(Math.round(income * 0.7))}. Your current expenses are ${formatCurrency(totalExpenses)}.`;
    }
    if (/\b(goal|emergency|fund|emergency fund)\b/.test(lowerText)) {
        if (monthlySavings <= 0) return 'Focus on reducing costs or increasing income first, then build your emergency fund.';
        return `A good emergency fund is 3 to 6 months of expenses: ${formatCurrency(Math.round(totalExpenses * 3))} to ${formatCurrency(Math.round(totalExpenses * 6))}.`;
    }
    if (/\b(what can i invest|what should i invest|best investment|investment advice)\b/.test(lowerText)) {
        if (monthlySavings <= 0) return 'You need positive savings first. Reduce expenses or increase income before choosing an investment plan.';
        return 'Consider a mix of SIP for growth, FD for safety, and a small portion in equity-based funds.';
    }
    if (/\b(payment|due|bill)\b/.test(lowerText)) {
        return 'I track expenses, not due dates. Add your expenses in the Expenses section and I can help summarize them.';
    }
    if (expenses.length === 0 && income <= 0) {
        return 'Welcome! To get started, please log in, enter your income in Profile, and add expenses in the Expenses section.';
    }

    return 'I can help with your income, expenses, savings, and investment questions. Try asking: How much did I save this month?';
}

function initChatbotUI() {
    const chatForm = document.getElementById('chatForm');
    const chatInput = document.getElementById('chatInput');
    const chatMessages = document.getElementById('chatMessages');
    if (!chatForm || !chatInput || !chatMessages) return;
    chatMessages.innerHTML = '';
    addChatMessage('Hello! Ask me about your spending, savings, or investments.', 'bot');
    chatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const userText = chatInput.value.trim();
        if (!userText) return;
        addChatMessage(userText, 'user');
        chatInput.value = '';
        setTimeout(() => {
            addChatMessage(generateChatResponse(userText), 'bot');
        }, 300);
    });
}

function initCalendarUI() {
    const calendarSection = document.getElementById('view-calendar');
    if (calendarSection) {
        renderCalendar();
    }
}

document.addEventListener('DOMContentLoaded', () => {
    initData();
    initSimulationUI();
    initCalendarUI();
    initChatbotUI();

    // Mobile Sidebar Toggle
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const sidebarCloseBtn = document.getElementById('sidebar-close-btn');
    const sidebar = document.getElementById('sidebar');

    if (mobileMenuBtn && sidebar) {
        mobileMenuBtn.addEventListener('click', () => {
            sidebar.classList.add('open');
        });
    }

    if (sidebarCloseBtn && sidebar) {
        sidebarCloseBtn.addEventListener('click', () => {
            sidebar.classList.remove('open');
        });
    }

    // Close sidebar when clicking a nav link on mobile
    const navLinksList = document.querySelectorAll('.nav-links li a');
    navLinksList.forEach(link => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= 768 && sidebar) {
                sidebar.classList.remove('open');
            }
        });
    });
});
