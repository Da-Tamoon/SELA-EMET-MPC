#!/bin/bash
cd frontend
npm install --legacy-peer-deps 2>/dev/null || npm install
npm run dev
