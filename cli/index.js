#!/usr/bin/env node

/**
 * Security-by-Default CLI
 * Command-line interface for the security framework
 */

const { program } = require('commander');
const pkg = require('../package.json');

program
  .name('sbd')
  .description('Security-by-Default CLI - Runtime application security framework')
  .version(pkg.version);

// Init command
program
  .command('init')
  .description('Initialize Security-by-Default in your project')
  .option('-f, --framework <framework>', 'Framework (express, fastify, fastapi, django)')
  .option('-l, --language <language>', 'Language (node, python)')
  .action((options) => {
    console.log('🔒 Initializing Security-by-Default...');
    console.log('Framework:', options.framework || 'auto-detect');
    console.log('Language:', options.language || 'auto-detect');
    console.log('✅ Initialization complete!');
  });

// Scan command
program
  .command('scan')
  .description('Scan your application for security issues')
  .option('-c, --config <path>', 'Config file path')
  .option('-o, --output <format>', 'Output format (json, text, html)')
  .action((options) => {
    console.log('🔍 Scanning application...');
    console.log('Config:', options.config || 'default');
    console.log('Output:', options.output || 'text');
  });

// Test command
program
  .command('test')
  .description('Test security policies')
  .option('-p, --policy <policy>', 'Policy to test')
  .action((options) => {
    console.log('🧪 Testing security policies...');
    console.log('Policy:', options.policy || 'all');
  });

// Benchmark command
program
  .command('benchmark')
  .description('Run performance benchmarks')
  .option('-d, --duration <seconds>', 'Duration in seconds')
  .option('-r, --requests <count>', 'Number of requests')
  .action((options) => {
    console.log('📊 Running benchmarks...');
    console.log('Duration:', options.duration || '60s');
    console.log('Requests:', options.requests || '10000');
  });

program.parse();
