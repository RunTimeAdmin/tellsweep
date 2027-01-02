// Every check that reads one file at a time. To add one: write src/rules/<rule-id>.mjs (see CONTRIBUTING.md),
// import it here, and add it to the list. The order here is the order they run in; findings are sorted afterwards.
import chatPreamble from './chat-preamble.mjs';
import chatSignoff from './chat-signoff.mjs';
import aiSelfReference from './ai-self-reference.mjs';
import chatgptCitation from './chatgpt-citation.mjs';
import aiToolFile from './ai-tool-file.mjs';
import elidedCode from './elided-code.mjs';
import stubComment from './stub-comment.mjs';
import proseAiPhrases from './prose-ai-phrases.mjs';
import mdEmojiHeading from './md-emoji-heading.mjs';
import secretInCode from './secret-in-code.mjs';
import publicEnvSecret from './public-env-secret.mjs';
import placeholderValue from './placeholder-value.mjs';
import phantomImport from './phantom-import.mjs';
import pyUndeclaredImport from './py-undeclared-import.mjs';
import committedEnvFile from './committed-env-file.mjs';
import promptEchoComment from './prompt-echo-comment.mjs';
import boxDrawingDivider from './box-drawing-divider.mjs';
import asciiBannerComment from './ascii-banner-comment.mjs';
import emojiLog from './emoji-log.mjs';
import localPathLeak from './local-path-leak.mjs';
import hedgingComment from './hedging-comment.mjs';
import backupFile from './backup-file.mjs';
import aiReportDoc from './ai-report-doc.mjs';
import standInComment from './stand-in-comment.mjs';
import fakeLatency from './fake-latency.mjs';
import swallowedPromise from './swallowed-promise.mjs';
import changeLabelComment from './change-label-comment.mjs';
import emdashComment from './emdash-comment.mjs';
import sectionLabelComment from './section-label-comment.mjs';
import doneHeading from './done-heading.mjs';
import builderReadme from './builder-readme.mjs';
import emdashProse from './emdash-prose.mjs';
import boldLabelList from './bold-label-list.mjs';
import titleCaseHeading from './title-case-heading.mjs';
import mcpInlineSecret from './mcp-inline-secret.mjs';
import mcpUnpinnedServer from './mcp-unpinned-server.mjs';
import mcpUnfrozenLauncher from './mcp-unfrozen-launcher.mjs';
import mcpShellWrapper from './mcp-shell-wrapper.mjs';
import mcpAutoApprove from './mcp-auto-approve.mjs';
import mcpBroadFilesystem from './mcp-broad-filesystem.mjs';
import agentPermissionBypass from './agent-permission-bypass.mjs';
import hiddenInstructionChar from './hidden-instruction-char.mjs';
import agentsMdUnread from './agents-md-unread.mjs';
import bidiControlInCode from './bidi-control-in-code.mjs';
import goUndeclaredImport from './go-undeclared-import.mjs';
import rustUndeclaredCrate from './rust-undeclared-crate.mjs';
import agentRemoteExec from './agent-remote-exec.mjs';
import agentBackdoor from './agent-backdoor.mjs';
import mojibakeText from './mojibake-text.mjs';
import sqlStringBuilt from './sql-string-built.mjs';
import unsanitizedHtml from './unsanitized-html.mjs';
import corsWildcard from './cors-wildcard.mjs';
import insecureCookie from './insecure-cookie.mjs';
import weakPasswordHash from './weak-password-hash.mjs';
import jwtNoExpiry from './jwt-no-expiry.mjs';
import uploadNoLimit from './upload-no-limit.mjs';
import openDatabaseRules from './open-database-rules.mjs';
import supabaseNoRls from './supabase-no-rls.mjs';
import supabaseDefinerExposed from './supabase-definer-exposed.mjs';
import supabaseUserEditsBilling from './supabase-user-edits-billing.mjs';
import supabaseOpenWritePolicy from './supabase-open-write-policy.mjs';
import supabaseOpenReadPolicy from './supabase-open-read-policy.mjs';
import publicBucket from './public-bucket.mjs';
import webhookUnverified from './webhook-unverified.mjs';
import stackTraceResponse from './stack-trace-response.mjs';
import debugModeOn from './debug-mode-on.mjs';
import tlsVerifyOff from './tls-verify-off.mjs';
import secretInLog from './secret-in-log.mjs';
import envNotIgnored from './env-not-ignored.mjs';
import noSecurityHeaders from './no-security-headers.mjs';
import signingKeyInCode from './signing-key-in-code.mjs';
import allowedHostsWildcard from './allowed-hosts-wildcard.mjs';
import debugEndpointExposed from './debug-endpoint-exposed.mjs';
import nginxAliasTraversal from './nginx-alias-traversal.mjs';
import clientPriceTrusted from './client-price-trusted.mjs';
import roleFromRequest from './role-from-request.mjs';
import loginNoRateLimit from './login-no-rate-limit.mjs';
import adminRouteNoAuth from './admin-route-no-auth.mjs';
import staticServesRoot from './static-serves-root.mjs';
import uploadUnsafeName from './upload-unsafe-name.mjs';
import promptInjectionSystem from './prompt-injection-system.mjs';
import aiRouteNoAuth from './ai-route-no-auth.mjs';
import supabaseServiceRoleClient from './supabase-service-role-client.mjs';
import stripeWebhookParsedBody from './stripe-webhook-parsed-body.mjs';
import vercelCronUnauthenticated from './vercel-cron-unauthenticated.mjs';
import googleFontsRemote from './google-fonts-remote.mjs';
import sessionReplayUnmasked from './session-replay-unmasked.mjs';
import marketingEmailNoUnsubscribe from './marketing-email-no-unsubscribe.mjs';

export default [
  // left behind by AI tools
  chatPreamble,
  chatSignoff,
  aiSelfReference,
  chatgptCitation,
  aiToolFile,
  committedEnvFile,
  secretInCode,
  publicEnvSecret,
  promptEchoComment,
  boxDrawingDivider,
  asciiBannerComment,
  emojiLog,
  localPathLeak,
  backupFile,
  aiReportDoc,
  builderReadme,
  // MCP server configs
  mcpInlineSecret,
  mcpUnpinnedServer,
  mcpUnfrozenLauncher,
  mcpShellWrapper,
  mcpAutoApprove,
  mcpBroadFilesystem,
  // agent settings and instruction files
  agentPermissionBypass,
  hiddenInstructionChar,
  agentsMdUnread,
  agentRemoteExec,
  agentBackdoor,
  // code
  elidedCode,
  placeholderValue,
  phantomImport,
  bidiControlInCode,
  pyUndeclaredImport,
  goUndeclaredImport,
  rustUndeclaredCrate,
  stubComment,
  hedgingComment,
  standInComment,
  fakeLatency,
  swallowedPromise,
  changeLabelComment,
  emdashComment,
  sectionLabelComment,
  // prose
  proseAiPhrases,
  mojibakeText,
  mdEmojiHeading,
  doneHeading,
  emdashProse,
  boldLabelList,
  titleCaseHeading,
  // app security: off unless asked for (--preset security, or named in .tellsweeprc.json)
  sqlStringBuilt,
  unsanitizedHtml,
  corsWildcard,
  insecureCookie,
  weakPasswordHash,
  jwtNoExpiry,
  uploadNoLimit,
  openDatabaseRules,
  supabaseNoRls,
  supabaseDefinerExposed,
  supabaseUserEditsBilling,
  supabaseOpenWritePolicy,
  supabaseOpenReadPolicy,
  publicBucket,
  webhookUnverified,
  stackTraceResponse,
  debugModeOn,
  tlsVerifyOff,
  secretInLog,
  envNotIgnored,
  noSecurityHeaders,
  signingKeyInCode,
  allowedHostsWildcard,
  debugEndpointExposed,
  nginxAliasTraversal,
  clientPriceTrusted,
  roleFromRequest,
  loginNoRateLimit,
  adminRouteNoAuth,
  staticServesRoot,
  uploadUnsafeName,
  promptInjectionSystem,
  aiRouteNoAuth,
  supabaseServiceRoleClient,
  stripeWebhookParsedBody,
  vercelCronUnauthenticated,
  // compliance: off unless asked for (--preset compliance, or tellsweep audit --compliance)
  googleFontsRemote,
  sessionReplayUnmasked,
  marketingEmailNoUnsubscribe,
];
