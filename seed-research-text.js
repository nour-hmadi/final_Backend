// Writes the full article and the authors of the six demo research posts (fictional authors).
// A post that already has a full article keeps it; add --force to replace it.
//   node seed-research-text.js
import dotenv from "dotenv";
import mongoose from "mongoose";
import Research from "./models/researchModel.js";

// In each article: an empty line starts a new paragraph, "## " starts a heading, math goes between $ signs.
const ARTICLES = {
  "Graph theory for public transport": {
    authors: "Dr. Omar Aziz and Dr. Lina Farah",
    body: String.raw`## The city as a graph
Each stop is a vertex, and each direct bus connection between two consecutive stops is an edge, weighted by the average travel time in minutes. The network becomes a weighted graph $G = (V, E)$ with $|V|$ stops and $|E|$ connections.

## Shortest routes
For a trip from stop $s$ to stop $t$, Dijkstra's algorithm finds the route with the smallest total time:
$$d(s,t) = \min_{P} \sum_{e \in P} w(e)$$
With a priority queue it runs in $O(|E| \log |V|)$ time, fast enough to answer a passenger instantly, even for thousands of stops.

## Which stops matter most
Not every stop is equally important. The betweenness centrality of a stop $v$ counts how many shortest routes pass through it:
$$C_B(v) = \sum_{s \neq v \neq t} \frac{\sigma_{st}(v)}{\sigma_{st}}$$
Here $\sigma_{st}$ is the number of shortest routes from $s$ to $t$, and $\sigma_{st}(v)$ the number that pass through $v$. The stops with the highest $C_B$ are those whose closure would push the most passengers onto longer routes.

## What we are testing
On a model network of 40 stops, we close stops one at a time and measure how the average travel time grows. The aim is to show where one extra connection would make the network most robust, so that no single closure cuts a neighbourhood off.`,
  },
  "Numerical methods for heat diffusion": {
    authors: "Dr. Samir Nassar and Dr. Karim Saad",
    body: String.raw`## The equation
The temperature $u(x,t)$ along a thin rod follows the heat equation:
$$\frac{\partial u}{\partial t} = \alpha \frac{\partial^2 u}{\partial x^2}$$
where $\alpha > 0$ is the thermal diffusivity of the material.

## A grid instead of a curve
We replace the rod by points $x_i = i\,\Delta x$ and time by steps $t_n = n\,\Delta t$, and write $u_i^n$ for the temperature at point $i$ after $n$ steps. The explicit scheme updates each point from its two neighbours:
$$u_i^{n+1} = u_i^n + r\,(u_{i+1}^n - 2u_i^n + u_{i-1}^n), \qquad r = \frac{\alpha\,\Delta t}{\Delta x^2}$$

## Stability
The explicit scheme is stable only when $r \le \tfrac{1}{2}$. Halving $\Delta x$ for more accuracy forces $\Delta t$ to be four times smaller, so the computation takes eight times longer: twice the points, four times the steps.

The implicit Crank–Nicolson scheme is stable for every $r$ and more accurate in time, but each step solves a tridiagonal linear system. The Thomas algorithm does this in $O(N)$ operations for $N$ points.

## What we compare
For a rod whose exact solution is known, we measure the error and the computing time of both schemes on grids from 50 to 5,000 points, to show when the simple explicit scheme is good enough and when the implicit one pays off.`,
  },
  "Bayesian statistics with small samples": {
    authors: "Dr. Maya Haddad",
    body: String.raw`## The problem
A workshop tests 10 parts from a new machine and finds 1 defect. The usual estimate, $\hat{p} = 1/10 = 10\%$, is very uncertain with so few observations, and with no defect at all it would claim the machine is perfect.

## Adding what we already know
Bayesian statistics combines the data with a prior distribution for the defect rate $p$. A convenient choice is the Beta distribution, $p \sim \text{Beta}(a, b)$, whose mean is $\frac{a}{a+b}$. If similar machines have had about 3% defects, the prior $\text{Beta}(3, 97)$ says so, with the weight of about 100 earlier observations.

## Updating
After $k$ defects in $n$ parts, the posterior distribution is again a Beta distribution:
$$p \mid \text{data} \sim \text{Beta}(a + k,\; b + n - k)$$
With the numbers above, the posterior is $\text{Beta}(4, 106)$, with mean $\frac{4}{110} \approx 3.6\%$. The single defect moves the estimate up a little, without trusting ten observations too much.

## What we study
How much should the prior count? We compare priors of different strengths on simulated production data and show how quickly the data take over as $n$ grows, since the posterior mean $\frac{a+k}{a+b+n}$ tends to $\frac{k}{n}$.`,
  },
  "Linear algebra behind machine learning": {
    authors: "Prof. Rana Khalil",
    body: String.raw`## One factorisation for every matrix
Every real $m \times n$ matrix $A$ can be written as
$$A = U \Sigma V^{T}$$
where $U$ and $V$ are orthogonal matrices and $\Sigma$ is diagonal, holding the singular values $\sigma_1 \ge \sigma_2 \ge \dots \ge 0$. This is the singular value decomposition (SVD).

## Keeping only what matters
Keeping the $k$ largest singular values gives
$$A_k = \sum_{i=1}^{k} \sigma_i \, u_i v_i^{T}$$
and the Eckart–Young theorem says that no matrix of rank $k$ is closer to $A$: the error is $\|A - A_k\|_2 = \sigma_{k+1}$.

## Image compression
A grayscale image is a matrix of pixel values. A $1000 \times 1000$ image holds a million numbers, but $A_{50}$ needs only $50 \times (1000 + 1000 + 1) = 100{,}050$, about a tenth, and it often looks almost the same, because the singular values of real images fall quickly.

## Recommendations
In a matrix of users and films, each entry is a rating. A low-rank approximation describes every user and every film by a few hidden "taste" factors, and the entries of $A_k$ that were missing become predicted ratings.

## What we study
We compare $A_k$ for several values of $k$, on images and on a small ratings data set, to show how one theorem of linear algebra explains two everyday technologies.`,
  },
  "Prime numbers and online security": {
    authors: "Prof. Rana Khalil and Dr. Samir Nassar",
    body: String.raw`## Easy one way, hard the other
Multiplying two large primes $p$ and $q$ is fast, even with hundreds of digits each. Recovering $p$ and $q$ from their product $n = pq$ is, as far as anyone knows, impractically slow on ordinary computers when $n$ has 2048 bits.

## How RSA uses it
1. Choose primes $p$ and $q$; compute $n = pq$ and $\varphi(n) = (p-1)(q-1)$.
2. Choose $e$ with $\gcd(e, \varphi(n)) = 1$, and compute $d$ with $e\,d \equiv 1 \pmod{\varphi(n)}$.
3. The public key is $(n, e)$; the private key is $d$.

A message $m$ is encrypted as $c \equiv m^{e} \pmod{n}$ and decrypted with $m \equiv c^{d} \pmod{n}$. Finding $d$ requires $\varphi(n)$, and knowing $\varphi(n)$ is as hard as factoring $n$.

## A small example
With $p = 61$ and $q = 53$: $n = 3233$, $\varphi(n) = 3120$, $e = 17$ and $d = 2753$, because $17 \times 2753 = 46801 = 15 \times 3120 + 1$. The message $m = 65$ becomes $c = 65^{17} \bmod 3233 = 2790$, and $2790^{2753} \bmod 3233 = 65$ again.

## What quantum computers change
Shor's algorithm factors $n$ in polynomial time on a large enough quantum computer, which would break RSA. Today's quantum computers are far too small for that, and new standards already exist that rely on other problems, such as lattices, for which no fast quantum method is known. Our project compares the mathematics of both families.`,
  },
  "Mathematical models of epidemics": {
    authors: "Dr. Karim Saad and Dr. Maya Haddad",
    body: String.raw`## Three groups
The SIR model divides a population of $N$ people into the susceptible $S$, the infected $I$ and the recovered $R$, with $S + I + R = N$. People move between the groups as follows:
$$\frac{dS}{dt} = -\beta \frac{S I}{N}, \qquad \frac{dI}{dt} = \beta \frac{S I}{N} - \gamma I, \qquad \frac{dR}{dt} = \gamma I$$
Here $\beta$ is the contact rate, and $\frac{1}{\gamma}$ is the average time a person stays infectious.

## The basic reproduction number
At the start almost everyone is susceptible, $S \approx N$, so $\frac{dI}{dt} \approx (\beta - \gamma) I$. The infection grows when
$$R_0 = \frac{\beta}{\gamma} > 1$$
where $R_0$ is the number of people one infected person infects in a fully susceptible population.

## Vaccination
Vaccinating a fraction $v$ of the population moves those people straight to $R$. The epidemic can no longer grow once $R_0 (1 - v) < 1$, that is, when
$$v > 1 - \frac{1}{R_0}$$
For $R_0 = 3$, vaccinating more than two thirds of the population is enough. Even below this threshold, vaccination lowers and delays the peak of $I(t)$: it flattens the curve.

## What we study
We solve the equations numerically with the Runge–Kutta method, fit $\beta$ and $\gamma$ to data from past seasonal outbreaks, and compare the predicted peak with and without vaccination.`,
  },
};

const force = process.argv.includes("--force");
dotenv.config();
await mongoose.connect(process.env.MONGO_URI);

for (const [title, { authors, body }] of Object.entries(ARTICLES)) {
  const post = await Research.findOne({ title });
  if (!post) console.log(`  - not found: "${title}"`);
  else if (post.body && !force) console.log(`  = kept (already has a full article): "${title}"`);
  else {
    await Research.updateOne({ _id: post._id }, { $set: { authors, body } });
    console.log(`  ✓ "${title}"`);
  }
}
await mongoose.disconnect();
