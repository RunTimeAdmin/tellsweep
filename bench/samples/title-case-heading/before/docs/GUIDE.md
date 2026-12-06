# Guide

## Installing The Command Line Tool

Run `npm install -g sitegen`. Node 18 or later.

## Creating Your First Project

Run `sitegen init` in an empty folder. It writes `site.toml` and a `pages/` folder.

## Writing Pages In Markdown

Each file in `pages/` becomes one page. Front matter sets the title and date.

## Deploying To A Static Host

Run `sitegen build`, then upload `dist/` to any static host.
