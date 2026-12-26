function matlab_reference
% MATLAB_REFERENCE  Reference values of the examples of the UCOntrol tools, calculated with MATLAB and Simulink.
%
%   >> matlab_reference
%
%   It writes matlab_results.mat in the current folder. It needs the Control System Toolbox and Simulink (R2024a).
%   If a case fails, its error is stored and the next one is calculated. The cases are described in README.md.

res = struct('id', {}, 'valor', {}, 'error', {});
t0 = tic;
fprintf('Reference values of UCOntrol\n----------------------------\n');

% ---------------------------------------------------------------- 1. Margins
% {id, numerator, denominator, dead time, K}
c = {
 'nyq_a',  1,                      pol([1 0],[1 1],[1 2]),              0, 2
 'nyq_b',  [1 1],                  pol([1 0 0],[0.1 1]),                0, 1
 'nyq_c',  [1 2],                  pol([1 -1],[1 5]),                   0, 4
 'nyq_d',  1,                      [1 1],                               1, 1
 'nyq_d2', 1,                      [1 1],                               1, 2
 'nyq_e',  [1 2 1],                [1 0 0 0],                           0, 2
 'nyq_f',  0.38*[1 0.1 0.55],      pol([1 0],[1 1],[1 0.06 0.5]),       0, 1
 'pm_a',   1,                      pol([1 0],[1 1]),                    0, 1
 'pm_b',   1,                      pol([1 0],[1 1],[0.5 1]),            0, 0.5
 'pm_c',   1,                      pol([1 0],[1 1]),                    0.5, 0.5
 'pm_d',   [1 0.2],                pol([1 0 0],[1 3]),                  0, 2
 'pm_e',   1,                      pol([1 0],[1 0.2 1]),                0, 0.15
 % designs on the Bode plot: C*G already multiplied
 'bode_P',  40*17.2,               pol([1 1],[1 5],[1 20]),             0, 1
 'bode_PI', 40*13.4*[2.5 1],       pol([2.5 0],[1 1],[1 5],[1 20]),     0, 1
 'bode_PD', 4*6.0*[0.1 1],         pol([1 0],[1 2]),                    0, 1
 'bode_PID',2*8.5*pol([5 1],[0.5 1]), pol([5 0],[5 1],[1 1],[0.2 1]),   0, 1
};
for i = 1:size(c,1)
    res = caso(res, ['margen_' c{i,1}], @() margenes(c{i,2}, c{i,3}, c{i,4}, c{i,5}));
end

% ---------------------------------------------------------------- 2. Time response
c = {
 'primer_orden',   1,           [1 1]
 'segundo_050',    1,           [1 1 1]
 'segundo_020',    1,           [1 0.4 1]
 'segundo_070',    4,           [1 2.8 4]
 'segundo_150',    1,           [1 3 1]
 'cero_neg',       [1/0.8 1],   [1 1 1]
 'cero_pos',       [-1/0.8 1],  [1 1 1]
 'polo_lejano',    5,           pol([1 1 1],[1 5])
 'polo_cercano',   0.5,         pol([1 1 1],[1 0.5])
 'lc_pm_a',        1,           [1 1 1]
 'lc_pm_d',        2*[1 0.2],   polysum(pol([1 0 0],[1 3]), 2*[1 0.2])
 'lc_pm_e',        0.15,        polysum(pol([1 0],[1 0.2 1]), 0.15)
 'lc_rl_b',        2,           polysum(pol([1 0],[1 1],[1 3]), 2)
};
for i = 1:size(c,1)
    res = caso(res, ['escalon_' c{i,1}], @() escalon(c{i,2}, c{i,3}));
end

% ---------------------------------------------------------------- 3. Root locus and Routh
% {id, numerator, denominator, values of K}
c = {
 'rl_a',    1,         pol([1 0],[1 2]),                 [0.5 1 4]
 'rl_b',    1,         pol([1 0],[1 1],[1 3]),           [2 12 20]
 'rl_c',    [1 3],     pol([1 0],[1 1]),                 [1 5 20]
 'rl_d',    1,         pol([1 0],[1 4],[1 4 20]),        [40 100 260 300]
 'rl_e',    [1 1],     pol([1 0],[1 -1]),                [0.5 1 3 6]
 'rl_f',    [1 2 2],   pol([1 0],[1 3],[1 4]),           [2 10]
 'routh_a', 1,         pol([1 0],[1 1],[1 2]),           [2 6 8]
 'routh_b', 1,         pol([1 1],[1 1],[1 1]),           [4 8 10]
 'routh_c', 1,         pol([1 0],[1 1 1],[1 2]),         [1 14/9 2]
 'routh_d', [1 3],     pol([1 0],[1 -1]),                [0.5 1 2]
 'routh_e', 1,         pol([1 0],[1 1],[1 0 2]),         [0.5 1 2]
 'routh_f', [1 1],     pol([1 0 0],[1 4]),               [2 10]
};
for i = 1:size(c,1)
    res = caso(res, c{i,1}, @() lugar(c{i,2}, c{i,3}, c{i,4}));
end

% ---------------------------------------------------------------- 4. Magnitude and angle conditions
c = {
 'eval_1', 1,       pol([1 0],[1 2]),             -1+1i
 'eval_2', 1,       pol([1 0],[1 1],[1 3]),       -0.5+1i
 'eval_3', [1 3],   pol([1 1],[1 2 5]),           -2+2i
 'eval_4', [1 2],   pol([1 1],[1 2 5]),           -0.5+1.5i
 'eval_5', [1 -1],  pol([1 2],[1 3]),             0.5+1i
};
for i = 1:size(c,1)
    res = caso(res, c{i,1}, @() evalua(c{i,2}, c{i,3}, c{i,4}));
end

% ---------------------------------------------------------------- 5. Steady-state error
c = {
 'error_t0', 4,           pol([1 1],[0.5 1])
 'error_t1', 2,           pol([1 0],[1 1])
 'error_t2', 4*[1 0.5],   pol([1 0 0],[1 2])
};
for i = 1:size(c,1)
    res = caso(res, c{i,1}, @() errores(c{i,2}, c{i,3}));
end

% ---------------------------------------------------------------- 6. Nonlinear versus linearized (ode45)
for q = [0.5 100; 0.5 10; 2 50; 3 -50]'
    res = caso(res, sprintf('deposito_h%g_dq%g', q(1), q(2)), @() deposito(q(1), q(2)));
end
for q = [45 2.5; 10 1; 80 0.1]'
    res = caso(res, sprintf('pendulo_th%g_dT%g', q(1), q(2)), @() pendulo(q(1), q(2)));
end

% ---------------------------------------------------------------- 7. PID loops (Simulink)
if exist('add_block') %#ok<EXIST>
    mdl = 'ucontrol_tmp';
    base = struct('num',0.8,'den',pol([6 1],[2 1]),'L',1,'K',1.5,'Ti',6,'Td',0,'N',10,'est','pid', ...
        'mn',-50,'mx',50,'rate',0,'aw','no','Tt',6,'dsp',10,'t1',2,'t2',1e9,'load',0,'tl',1e9,'T',120,'tanque',-1,'antes',false);

    % 7a. PID loop response (set point and load)
    P = struct('num',{{0.8,-0.8,1,0.2,1,1}}, ...
        'den',{{pol([6 1],[2 1]),pol([6 1],[2 1]),pol([1 1],[0.5 1]),pol([1 0],[2 1]),[2 1],[1 0.4 1]}}, ...
        'L',[1 1 0 0 5 0],'K',[1.5 -1.5 2 1.5 0.3 0.3],'Ti',[6 6 1.2 20 2.5 1],'T',[120 120 20 150 100 120]);
    idp = 'hfqiro';
    for i = 1:6
        b = base; b.num = P.num{i}; b.den = P.den{i}; b.L = P.L(i); b.K = P.K(i); b.Ti = P.Ti(i); b.T = P.T(i);
        b.t1 = b.T/60; b.load = -10; b.tl = b.T/3; b.antes = true;
        res = caso(res, ['pid_' idp(i)], @() lazo(mdl, b));
    end
    est = {'pid','pi_d','i_pd'};
    for i = 1:3
        b = base; b.K = 3; b.Td = 1.5; b.est = est{i}; b.load = -10; b.tl = 40; b.antes = true;
        res = caso(res, ['pid_h_Td_' est{i}], @() lazo(mdl, b));
    end

    % 7b. Windup and anti-windup (OP limits 0-80 %, operating point 50 %)
    P = struct('num',{{0.8,1}}, 'den',{{pol([6 1],[2 1]),pol([1 1],[0.5 1])}}, ...
        'L',[1 0],'K',[1.5 2],'Ti',[6 1.2],'T',[150 25]);
    idp = 'hq'; aw = {'no','bc','clamp'};
    for i = 1:2
        for j = 1:4
            b = base; b.num = P.num{i}; b.den = P.den{i}; b.L = P.L(i); b.K = P.K(i); b.Ti = P.Ti(i); b.T = P.T(i);
            b.t1 = b.T/60; b.t2 = b.T/2; b.dsp = 20; b.mn = -50; b.mx = 30; b.Tt = b.Ti;
            if j == 1
                nom = 'ideal'; b.mn = -1e6; b.mx = 1e6;
            else
                nom = aw{j-1}; b.aw = aw{j-1};
            end
            res = caso(res, ['windup_' idp(i) '_' nom], @() lazo(mdl, b));
        end
    end
    b = base; b.T = 150; b.t1 = 2.5; b.t2 = 75; b.dsp = 20; b.mx = 30; b.rate = 5; b.aw = 'bc'; b.Tt = 6;
    res = caso(res, 'windup_h_bc_velocidad', @() lazo(mdl, b));

    % 7c. Tuning rules (model K = 0.8, L = 2.5, T = 9; process 0.8 e^-2s/((8s+1)(s+1)); initial OP 30 %)
    K = 0.8; L = 2.5; T = 9;
    kc = T/(K*2*L); ti = min(T, 8*L); td = L/3;
    r = {
     'zn_pi',  0.9*T/(K*L), 3.3*L, 0
     'zn_pid', 1.2*T/(K*L), 2*L, 0.5*L
     'am_pi',  0.15/K+(0.35-L*T/(L+T)^2)*T/(K*L), 0.35*L+13*L*T^2/(T^2+12*L*T+7*L^2), 0
     'am_pid', (0.2+0.45*T/L)/K, L*(0.4*L+0.8*T)/(L+0.1*T), 0.5*L*T/(0.3*L+T)
     'la_pi',  T/(K*(L+T)), T, 0
     'la_pid', (L/2+T)/(K*(L/2+T)), T+L/2, L*T/(L+2*T)
     'sk_pi',  kc, ti, 0
     'sk_pid', kc*(1+td/ti), ti+td, ti*td/(ti+td)
    };
    for i = 1:size(r,1)
        b = base; b.num = 0.8; b.den = pol([8 1],[1 1]); b.L = 2; b.K = r{i,2}; b.Ti = r{i,3}; b.Td = r{i,4};
        b.mn = -30; b.mx = 70; b.dsp = 10; b.t1 = 1; b.load = -10; b.tl = 40; b.T = 80;
        b.antes = true;                          % the load enters before the dead time of the process
        res = caso(res, ['sintonia_' r{i,1}], @() lazo(mdl, b));
        res = caso(res, ['Ms_' r{i,1}], @() sensibilidad(b));
    end

    % 7d. Conical tank: the same tuning at three operating points
    for h0 = [20 50 80]
        b = base; b.K = 2.5; b.Ti = 8; b.L = 1; b.dsp = 10; b.t1 = 1; b.T = 80; b.tanque = h0;
        res = caso(res, sprintf('conico_%d', h0), @() lazo(mdl, b));
    end
    if bdIsLoaded(mdl), close_system(mdl, 0); end
else
    fprintf('Simulink is not available: part 7 is skipped.\n');
end

% ---------------------------------------------------------------- save
info.version = version;
info.fecha = datestr(now, 'yyyy-mm-dd HH:MM:SS'); %#ok<TNOW1,DATST>
info.segundos = toc(t0);
save('matlab_results.mat', 'res', 'info', '-v7');
nerr = sum(~cellfun(@isempty, {res.error}));
fprintf('------------------------\n%d cases, %d with errors, %.0f s\n', numel(res), nerr, info.segundos);
fprintf('Saved: %s\n', fullfile(pwd, 'matlab_results.mat'));
end

% ==================================================================== auxiliary functions
function res = caso(res, id, f)
% Run a case and store its result or its error.
k = numel(res) + 1;
res(k).id = id; res(k).valor = []; res(k).error = '';
try
    res(k).valor = f();
    fprintf('  %-28s ok\n', id);
catch e
    res(k).error = e.message;
    fprintf('  %-28s ERROR: %s\n', id, e.message);
end
end

function p = pol(varargin)
% Product of polynomials.
p = 1;
for i = 1:nargin, p = conv(p, varargin{i}); end
end

function r = polysum(a, b)
% Sum of polynomials of different degree.
n = max(numel(a), numel(b));
r = [zeros(1, n-numel(a)) a] + [zeros(1, n-numel(b)) b];
end

function r = margenes(num, den, L, K)
% Crossovers, phase and gain margins (allmargin) and maximum sensitivity.
if L > 0, G = tf(K*num, den, 'InputDelay', L); else, G = tf(K*num, den); end
m = allmargin(G);
r.wc = m.PMFrequency; r.MF = m.PhaseMargin; r.wg = m.GMFrequency; r.MG = m.GainMargin;
r.estable = m.Stable;
if L == 0
    p = roots(polysum(den, K*num));
    r.polos_lc = p;
end
w = logspace(-4, 4, 400001);                 % maximum sensitivity, by frequency sweep
H = squeeze(freqresp(G, w));
[r.Ms, i] = max(1./abs(1 + H(:)));
r.wMs = w(i);
end

function r = escalon(num, den)
% Unit step response and its characteristics.
G = tf(num, den);
T = 12/min(abs(real(roots(den))));
t = linspace(0, T, 40001)';
y = step(G, t);
r.t = t(1:20:end); r.y = y(1:20:end);
yf = dcgain(G);
S = stepinfo(y, t, yf);                      % 10-90 % and 2 % band
r.info = S;
[r.ymax, i] = max(y); r.tmax = t(i); r.ymin = min(y); r.yf = yf;
end

function r = lugar(num, den, Ks)
% Closed-loop poles, critical gains and breakaway points.
r.K = Ks; r.polos = cell(1, numel(Ks));
for i = 1:numel(Ks), r.polos{i} = roots(polysum(den, Ks(i)*num)); end
m = allmargin(tf(num, den));
r.Kcrit = m.GainMargin; r.wcrit = m.GMFrequency;
N = polyder(den); M = polyder(num);          % N'D - ND' = 0
s = roots(polysum(conv(N, num), -conv(den, M)));
r.ruptura_s = s; r.ruptura_K = -polyval(den, s)./polyval(num, s);
end

function r = evalua(num, den, s0)
% Magnitude and angle of G at a point of the s-plane.
g = evalfr(tf(num, den), s0);
r.s0 = s0; r.modulo = abs(g); r.arg = angle(g)*180/pi; r.dB = 20*log10(abs(g));
end

function r = errores(num, den)
% Error constants and errors for step, ramp and parabola (t^2/2).
r.Kp = polyval(num, 0)/polyval(den, 0);
E = tf(den, polysum(den, num));              % E(s)/R(s)
r.e = [NaN NaN NaN];
if isstable(E)
    a = den; b = polysum(den, num);
    for k = 1:3
        r.e(k) = polyval(a, 0)/polyval(b, 0); % limit of E/R/s^(k-1)
        if abs(polyval(a, 0)) > 1e-12
            if k < 3, r.e(k+1:3) = Inf; end
            break
        end
        a = a(1:end-1);                       % division by s
    end
end
end

function r = deposito(h0, dq)
% Tank with constant cross-section: A dh/dt = q - k sqrt(h).
A = 2; k = 0.5; H = 5;
q0 = k*sqrt(h0); q1 = q0*(1 + dq/100);
tau = 2*A*sqrt(h0)/k; ts = max(1, round(tau/4));
if q1 > 0, h1 = (q1/k)^2; else, h1 = 0; end
if h1 > 0, tau1 = 2*A*sqrt(h1)/k; else, tau1 = tau; end
dur = ts + min(200, 6*max(tau, tau1));
op = odeset('RelTol', 1e-9, 'AbsTol', 1e-10);
t = linspace(ts, dur, 601)';
[~, h] = ode45(@(t, h) (q1 - k*sqrt(max(h, 0)))/A, t, h0, op);
[~, hl] = ode45(@(t, h) (q1 - q0 - k/(2*sqrt(h0))*(h - h0))/A, t, h0, op);
r.t = t; r.h = min(h, H); r.hlin = hl; r.K = 2*sqrt(h0)/k; r.tau = tau; r.hf = h1;
end

function r = pendulo(th0, dT)
% Pendulum: J th'' + b th' + m g l sin(th) = T.
m = 1; l = 1; g = 9.81; b = 1; J = m*l^2; mgl = m*g*l;
a = th0*pi/180; T0 = mgl*sin(a); c = mgl*cos(a);
op = odeset('RelTol', 1e-9, 'AbsTol', 1e-10);
t = linspace(1, 13, 1201)';
[~, x] = ode45(@(t, x) [x(2); (T0 + dT - b*x(2) - mgl*sin(x(1)))/J], t, [a; 0], op);
[~, z] = ode45(@(t, x) [x(2); (dT - b*x(2) - c*(x(1) - a))/J], t, [a; 0], op);
r.t = t; r.th = x(:,1)*180/pi; r.thlin = z(:,1)*180/pi; r.K = 1/c; r.wn = sqrt(c/J); r.xi = b/(2*J*r.wn);
end

function r = sensibilidad(b)
% Maximum sensitivity of the loop with a PID controller (filtered derivative).
w = logspace(-4, 3, 400001); s = 1i*w;
C = b.K*(1 + 1./(b.Ti*s) + b.Td*s./(b.Td/b.N*s + 1));
G = polyval(b.num, s)./polyval(b.den, s).*exp(-b.L*s);
[r.Ms, i] = max(1./abs(1 + C.*G)); r.w = w(i);
end

function r = lazo(m, b)
% Build and simulate a PID loop in Simulink. All the signals are deviations from the operating point, except in the
% conical tank.
if bdIsLoaded(m), close_system(m, 0); end
new_system(m);
n = @(x) mat2str(x, 17);
A = @(lib, nom, varargin) add_block(lib, [m '/' nom], varargin{:});
C = @(a, z) add_line(m, a, z, 'autorouting', 'off');
cu = 0; cy = 0;                                    % operating point of the conical tank
if b.tanque >= 0
    ctq = 0.141421; cu = sqrt(b.tanque)/ctq; cy = b.tanque;
    b.mn = -cu; b.mx = 100 - cu;
end
% set point: pulse between t1 and t2
A('simulink/Sources/Step', 'SP1', 'Time', n(b.t1), 'Before', '0', 'After', n(b.dsp), 'SampleTime', '0');
A('simulink/Sources/Step', 'SP2', 'Time', n(b.t2), 'Before', '0', 'After', n(-b.dsp), 'SampleTime', '0');
A('simulink/Math Operations/Sum', 'SP', 'Inputs', '++');
C('SP1/1', 'SP/1'); C('SP2/1', 'SP/2');
A('simulink/Math Operations/Sum', 'e', 'Inputs', '+-');
C('SP/1', 'e/1');
% proportional and derivative actions, according to the structure
A('simulink/Math Operations/Gain', 'menosPV', 'Gain', '-1');
A('simulink/Math Operations/Gain', 'P', 'Gain', n(b.K));
if strcmp(b.est, 'i_pd'), C('menosPV/1', 'P/1'); else, C('e/1', 'P/1'); end
A('simulink/Math Operations/Sum', 'u', 'Inputs', '+++');
C('P/1', 'u/1');
if b.Td > 0
    A('simulink/Continuous/Transfer Fcn', 'D', 'Numerator', n([b.K*b.Td 0]), 'Denominator', n([b.Td/b.N 1]));
    if strcmp(b.est, 'pid'), C('e/1', 'D/1'); else, C('menosPV/1', 'D/1'); end
else
    A('simulink/Sources/Constant', 'D', 'Value', '0');
end
C('D/1', 'u/3');
% actuator
A('simulink/Discontinuities/Saturation', 'sat', 'UpperLimit', n(b.mx), 'LowerLimit', n(b.mn));
C('u/1', 'sat/1'); act = 'sat/1';
if b.rate > 0
    A('simulink/Discontinuities/Rate Limiter', 'vel', 'RisingSlewLimit', n(b.rate), 'FallingSlewLimit', n(-b.rate));
    C('sat/1', 'vel/1'); act = 'vel/1';
end
% integral action and anti-windup
A('simulink/Math Operations/Gain', 'Ki', 'Gain', n(b.K/b.Ti)); C('e/1', 'Ki/1');
A('simulink/Continuous/Integrator', 'I', 'InitialCondition', '0');
switch b.aw
    case 'bc'
        A('simulink/Math Operations/Sum', 'dif', 'Inputs', '+-'); C(act, 'dif/1'); C('u/1', 'dif/2');
        A('simulink/Math Operations/Gain', 'Kt', 'Gain', n(1/b.Tt)); C('dif/1', 'Kt/1');
        A('simulink/Math Operations/Sum', 'dI', 'Inputs', '++'); C('Ki/1', 'dI/1'); C('Kt/1', 'dI/2');
        C('dI/1', 'I/1');
    case 'clamp'
        A('simulink/Signal Routing/Mux', 'mx', 'Inputs', '3'); C('Ki/1', 'mx/1'); C('u/1', 'mx/2'); C(act, 'mx/3');
        A('built-in/Fcn', 'dI', 'Expr', 'u(1)*(1-((abs(u(2)-u(3))>1e-9)&&(sgn(u(2)-u(3))==sgn(u(1)))))');
        C('mx/1', 'dI/1'); C('dI/1', 'I/1');
    otherwise
        C('Ki/1', 'I/1');
end
C('I/1', 'u/2');
% dead time, load (after or before it) and process
A('simulink/Sources/Step', 'carga', 'Time', n(b.tl), 'Before', '0', 'After', n(b.load), 'SampleTime', '0');
A('simulink/Math Operations/Sum', 'v0', 'Inputs', '++'); C('carga/1', 'v0/2');
v = 'v0/1';
if b.L > 0
    A('simulink/Continuous/Transport Delay', 'ret', 'DelayTime', n(b.L), 'InitialOutput', '0', 'BufferSize', '200000');
    if b.antes
        C(act, 'v0/1'); C('v0/1', 'ret/1'); v = 'ret/1';
    else
        C(act, 'ret/1'); C('ret/1', 'v0/1');
    end
else
    C(act, 'v0/1');
end
if b.tanque >= 0
    % A(h) dh/dt = c u - sqrt(h),  A(h) = 1.81019 (0.25 + 0.75 h/100)^2
    A('simulink/Signal Routing/Mux', 'mt', 'Inputs', '2'); C(v, 'mt/1');
    A('built-in/Fcn', 'dh', 'Expr', ...
        sprintf('(0.141421*(u(1)+%.17g)-sqrt(u(2)))/(1.81019*(0.25+0.0075*u(2))^2)', cu));
    C('mt/1', 'dh/1');
    A('simulink/Continuous/Integrator', 'h', 'InitialCondition', n(cy)); C('dh/1', 'h/1'); C('h/1', 'mt/2');
    A('simulink/Sources/Constant', 'h0', 'Value', n(cy));
    A('simulink/Math Operations/Sum', 'y', 'Inputs', '+-'); C('h/1', 'y/1'); C('h0/1', 'y/2');
else
    A('simulink/Continuous/Transfer Fcn', 'y', 'Numerator', n(b.num), 'Denominator', n(b.den)); C(v, 'y/1');
end
C('y/1', 'e/2'); C('y/1', 'menosPV/1');
% recording
A('simulink/Sources/Clock', 'reloj');
s = {'reloj/1','s_t'; 'SP/1','s_sp'; 'y/1','s_pv'; act,'s_op'; 'u/1','s_u'};
for i = 1:size(s, 1)
    A('simulink/Sinks/To Workspace', s{i,2}, 'VariableName', s{i,2}, 'SaveFormat', 'Array', ...
        'MaxDataPoints', 'inf', 'Decimation', '10', 'SampleTime', '-1');
    C(s{i,1}, [s{i,2} '/1']);
end
h = b.T/60000;
o = sim(m, 'Solver', 'ode4', 'FixedStep', n(h), 'StopTime', n(b.T), ...
    'ReturnWorkspaceOutputs', 'on');
t = o.get('s_t'); sp = o.get('s_sp'); pv = o.get('s_pv'); op = o.get('s_op'); u = o.get('s_u');
r.IAE = trapz(t, abs(sp - pv)); r.TV = abs(op(1)) + sum(abs(diff(op)));
q = t >= b.t1 & t < min([b.t2 b.tl b.T+1]);
r.Mp = max(0, (max(pv(q)/b.dsp) - 1)*100);
k = 1:3:numel(t);                                   % about 2000 points per curve
r.t = t(k); r.sp = sp(k); r.pv = pv(k); r.op = op(k); r.u = u(k); r.param = b;
end
