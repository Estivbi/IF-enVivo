# Texto para Devpost (en inglés)

Revisar antes de enviar. Actualizar cuando esté FOCOS-3.

## Project name
FOCOS: Is there a fire nearby?

## Tagline
Ask about wildfires near you in Spain, with distances computed by code and not guessed by a model.

## Inspiration
When there is smoke on the horizon, people want one short answer: how close is it, and how old is that information? A model alone can make both up.

## What it does
FOCOS detects wildfires in Spain from NASA satellite data. Its agentic page lets you pick a place, or share your location, and get the nearest fires and the age of the data. You can use the page directly or ask two agents running in your browser.

## How we built it
A Neuro SAN network with two agents and one site action, run by the open agentic web browser runtime. The site pays for a default model; visitors can bring their own key. The action computes distance and data age in plain JavaScript. The data comes from our existing pipeline: satellite detections, clustering and geocoding.

## Challenges
Making sure the assistant never answers about a place nobody asked for, and that a visitor's location cannot be worked out from the distances it receives.

## What we are proud of
The page is useful without any key, and every number in an answer comes from code.

## What we learned
Deterministic work belongs in site actions; the model should only explain the result.

## What's next
A second website (a test municipality with its evacuation plan) that FOCOS can consult, only after the visitor agrees.

## Built before and during the hackathon
FOCOS already existed as a map. New for this hackathon: the agentic page, the agent network, the site action, the public API access for other origins and the English materials.
