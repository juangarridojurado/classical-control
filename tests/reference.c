/*
 * Reference simulation for accuracy.py: a loop with a PID controller, limits of the actuator, dead time and a process
 * given by its transfer function, with a constant input in each step and a very large number of steps. It shares no
 * code with the tools and uses a different method, so that both can be compared.
 *
 * Each case of the standard input is a list of numbers:
 *   order N of the process; N coefficients a0...aN-1 of the denominator (monic) and N of the numerator (ascending)
 *   dead time; KP; TI (0: no integral action); TD; derivative filter N; weights of the set-point in P and in D
 *   end of the simulation; set-point step and its time; second set-point step and its time; load step and its time
 *   lower and upper limits of the OP; rate limit (0: none); anti-windup (0: none, 1: clamping, 2: back-calculation); Tt
 *   number of steps; number of values to write
 * For each case it writes one line with the output of the process at equally spaced times.
 * All the signals are deviations from the initial steady state.
 */
#include <math.h>
#include <stdio.h>
#include <stdlib.h>

#define MAX_ORDER 16
#define DIVERGED 1e7

static double number(void) {
  double value;
  if (scanf("%lf", &value) != 1) exit(EXIT_FAILURE);
  return value;
}

/* Derivative of the state in controllable canonical form. */
static void derivative(int order, const double *a, const double *x, double input, double *dx) {
  double last = input;
  for (int i = 0; i < order; i++) last -= a[i] * x[i];
  for (int i = 0; i < order - 1; i++) dx[i] = x[i + 1];
  dx[order - 1] = last;
}

/* One step of the 4th-order Runge-Kutta method with constant input. */
static void advance(int order, const double *a, double *x, double input, double h) {
  const double fraction[4] = {0, 0.5, 0.5, 1}, weight[4] = {1, 2, 2, 1};
  double k[MAX_ORDER] = {0}, sum[MAX_ORDER] = {0}, trial[MAX_ORDER];
  for (int stage = 0; stage < 4; stage++) {
    for (int i = 0; i < order; i++) trial[i] = x[i] + fraction[stage] * h * k[i];
    derivative(order, a, trial, input, k);
    for (int i = 0; i < order; i++) sum[i] += weight[stage] * k[i];
  }
  for (int i = 0; i < order; i++) x[i] += h / 6 * sum[i];
}

int main(void) {
  double first;
  while (scanf("%lf", &first) == 1) {
    const int order = (int)first;
    double a[MAX_ORDER], c[MAX_ORDER], x[MAX_ORDER] = {0};
    for (int i = 0; i < order; i++) a[i] = number();
    for (int i = 0; i < order; i++) c[i] = number();
    const double delay = number(), kp = number(), ti = number(), td = number(), filter = number();
    const double weight_p = number(), weight_d = number(), end = number();
    const double step1 = number(), time1 = number(), step2 = number(), time2 = number();
    const double load = number(), load_time = number(), low = number(), high = number(), rate = number();
    const int anti_windup = (int)number();
    const double tracking = number();
    const long steps = (long)number(), values = (long)number();

    const double h = end / steps;
    const long delay_steps = lround(delay / h);
    const long k1 = lround(time1 / h), k2 = lround(time2 / h), k_load = lround(load_time / h), every = steps / values;
    double *line = calloc(delay_steps + 1, sizeof(double)); /* input of the last steps, for the dead time */
    long position = 0;
    double y = 0, integral = 0, derivative_action = 0, previous = 0, op = 0;

    for (long k = 0; k <= steps; k++) {
      const double sp = (k >= k1 ? step1 : 0) + (k >= k2 ? step2 : 0), error = sp - y, d_input = weight_d * sp - y;
      if (td > 0) {
        const double t = td + filter * h;
        derivative_action = td / t * derivative_action + kp * td * filter / t * (d_input - previous);
      }
      previous = d_input;
      const double requested = kp * (weight_p * sp - y) + integral + derivative_action;
      double limited = fmin(high, fmax(low, requested));
      if (rate > 0) limited = fmin(op + rate * h, fmax(op - rate * h, limited));
      op = limited;
      if (ti > 0) {
        double change = kp * h / ti * error;
        if (anti_windup == 1 && fabs(requested - op) > 1e-9 && (requested > op) == (change > 0)) change = 0;
        if (anti_windup == 2) change += (1 - exp(-h / tracking)) * (op - requested);
        integral += change;
      }
      if (k % every == 0) printf("%.9g ", y);

      double input = op + (k >= k_load ? load : 0);
      if (delay_steps) {
        const double delayed = line[position];
        line[position] = input;
        position = (position + 1) % delay_steps;
        input = delayed;
      }
      advance(order, a, x, input, h);
      y = 0;
      for (int i = 0; i < order; i++) y += c[i] * x[i];
      if (!(fabs(y) < DIVERGED)) y = DIVERGED;
    }
    putchar('\n');
    free(line);
  }
  return 0;
}
