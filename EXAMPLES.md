# Examples of the article

Links to the four examples of the article on UCOntrol. Each one opens the tool with its configuration.

To use them with an archived version, download it from [Zenodo](https://doi.org/10.5281/zenodo.25592994), open the HTML file of the tool in the browser and add to its address the part of the link that starts with `?`.

## 1. One tuning, two operating points

Real-time PID loop with the conical tank, PI controller with K<sub>P</sub> = 2.5 and T<sub>I</sub> = 8 min, at 4× speed:

- [Set point at 80 %](https://juangarridojurado.github.io/classical-control/pid-loop-simulator.html?lang=en&spd=4&proc=t&nSP=80&nK=2.5&nI=8)
- [Set point at 20 %](https://juangarridojurado.github.io/classical-control/pid-loop-simulator.html?lang=en&spd=4&proc=t&nSP=20&nK=2.5&nI=8)

The simulation starts at 50 %. Wait until the level settles (about 40 min of simulated time, 10 s at this speed) and increase the set point by 10 %, to 90 % or 30 %.

## 2. What the controller asks for and what the actuator gives

- [Windup with an upper limit of 80 %, without and with back-calculation](https://juangarridojurado.github.io/classical-control/pid-antiwindup.html?lang=en&nS=30&%40awS=1)

The upper limit of 80 % is the initial value of the tool. Select «OP requested by the controller» in the legend to see also the output that the controller asks for; the link does not keep the curves chosen in the legend.

## 3. Good margins, poor robustness

- [Misleading margins, with K = 1](https://juangarridojurado.github.io/classical-control/nyquist-stability.html?lang=en&gin=0.38%28s%5E2%2B0.1s%2B0.55%29%2F%28s%28s%2B1%29%28s%5E2%2B0.06s%2B0.5%29%29&nK=1&%40ej=5)

## 4. Designing on the asymptotic Bode plot

- [PI controller with K<sub>P</sub> = 13.4 and T<sub>I</sub> = 2.5 s](https://juangarridojurado.github.io/classical-control/bode-controller-design.html?lang=en&nKp=13.4&nTi=2.5&%40seg=1)
