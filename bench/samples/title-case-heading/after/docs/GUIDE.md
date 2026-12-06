# Guide

## Installing the command line tool

Run `npm install -g sitegen`. Node 18 or later.

## Creating your first project

Run `sitegen init` in an empty folder. It writes `site.toml` and a `pages/` folder.

## Writing pages in Markdown

Each file in `pages/` becomes one page. Front matter sets the title and date.

## Deploying to a static host

Run `sitegen build`, then upload `dist/` to any static host.
