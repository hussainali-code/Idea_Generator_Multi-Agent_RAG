| Model | n | MAE | Within 1 point | Valid JSON | Real evidence ids | Latency (ms) | Cost/score (USD) |
|---|---|---|---|---|---|---|---|
| base | 60 | 1.57 | 55% | 70% | 57% | 7611 | 0.000000 |
| finetuned | 60 | 1.15 | 73% | 100% | 100% | 12396 | 0.000000 |
| hosted | 60 | 1.98 | 50% | 100% | 81% | 931 | 0.000000 |

Cases where fine-tuning did not help:
- idea_0168ea06:risk: fine-tuned error is 3.0 points worse than base
- idea_7eab2b7e:risk: fine-tuned error is 2.0 points worse than base
- idea_7915386a:learning: fine-tuned error is 1.0 points worse than base
- idea_6ceeffa2:feasibility: fine-tuned error is 1.0 points worse than base
- idea_5d6705d1:differentiation: fine-tuned error is 1.0 points worse than base
