/* 公開函式 dispatcher 安裝（唯一定義點）：全部 feature 模組載入後，
 * 把已註冊 hook stage 的一般目標換成 HookPipeline dispatcher。
 * 已有專屬管線的目標不在此列，其公開定義在正確位置呼叫
 * HookPipeline.around：presentEvent/presentGate/endRun/endTavern/
 * renderStatus/bonusBreakdown/loadGame/checkModeText/proceedNext/
 * useItem/actorForState/handleFreeInner（守衛/結算層維持最外）。
 * stage 清單可用 HookPipeline.stages("目標") 檢視。 */
if (typeof Bridge !== "undefined" && typeof Bridge.lure === "function")
  Bridge.lure = HookPipeline.install("Bridge.lure", Bridge.lure);
if (typeof Bridge !== "undefined" && typeof Bridge.toGuardian === "function")
  Bridge.toGuardian = HookPipeline.install("Bridge.toGuardian", Bridge.toGuardian);
if (typeof CHAIN_NEXT !== "undefined" && typeof CHAIN_NEXT.faction === "function")
  CHAIN_NEXT.faction = HookPipeline.install("CHAIN_NEXT.faction", CHAIN_NEXT.faction);
if (typeof CompanionTalk !== "undefined" && typeof CompanionTalk.handle === "function")
  CompanionTalk.handle = HookPipeline.install("CompanionTalk.handle", CompanionTalk.handle);
if (typeof FactGuard !== "undefined" && typeof FactGuard.clean === "function")
  FactGuard.clean = HookPipeline.install("FactGuard.clean", FactGuard.clean);
if (typeof Facts !== "undefined" && typeof Facts.desc === "function")
  Facts.desc = HookPipeline.install("Facts.desc", Facts.desc);
if (typeof Narration !== "undefined" && typeof Narration.apply === "function")
  Narration.apply = HookPipeline.install("Narration.apply", Narration.apply);
if (typeof Narration !== "undefined" && typeof Narration.ensure === "function")
  Narration.ensure = HookPipeline.install("Narration.ensure", Narration.ensure);
if (typeof SkillEvaluator !== "undefined" && typeof SkillEvaluator.evaluate === "function")
  SkillEvaluator.evaluate = HookPipeline.install("SkillEvaluator.evaluate", SkillEvaluator.evaluate);
if (typeof Tags !== "undefined" && typeof Tags.payoffLine === "function")
  Tags.payoffLine = HookPipeline.install("Tags.payoffLine", Tags.payoffLine);
if (typeof Tags !== "undefined" && typeof Tags.presentLine === "function")
  Tags.presentLine = HookPipeline.install("Tags.presentLine", Tags.presentLine);
if (typeof Teller !== "undefined" && typeof Teller._unpend === "function")
  Teller._unpend = HookPipeline.install("Teller._unpend", Teller._unpend);
if (typeof Teller !== "undefined" && typeof Teller.persona === "function")
  Teller.persona = HookPipeline.install("Teller.persona", Teller.persona);
if (typeof Teller !== "undefined" && typeof Teller.scene === "function")
  Teller.scene = HookPipeline.install("Teller.scene", Teller.scene);
if (typeof World !== "undefined" && typeof World.state === "function")
  World.state = HookPipeline.install("World.state", World.state);
if (typeof actGuardianLine === "function") actGuardianLine = HookPipeline.install("actGuardianLine", actGuardianLine);
if (typeof afterResolution === "function") afterResolution = HookPipeline.install("afterResolution", afterResolution);
if (typeof authAction === "function") authAction = HookPipeline.install("authAction", authAction);
if (typeof buildSchedule === "function") buildSchedule = HookPipeline.install("buildSchedule", buildSchedule);
if (typeof chooseOption === "function") chooseOption = HookPipeline.install("chooseOption", chooseOption);
if (typeof clearFactor === "function") clearFactor = HookPipeline.install("clearFactor", clearFactor);
if (typeof closeDrawer === "function") closeDrawer = HookPipeline.install("closeDrawer", closeDrawer);
if (typeof codexFoeList === "function") codexFoeList = HookPipeline.install("codexFoeList", codexFoeList);
if (typeof codexHtml === "function") codexHtml = HookPipeline.install("codexHtml", codexHtml);
if (typeof codexNorm === "function") codexNorm = HookPipeline.install("codexNorm", codexNorm);
if (typeof codexProgress === "function") codexProgress = HookPipeline.install("codexProgress", codexProgress);
if (typeof codexSideList === "function") codexSideList = HookPipeline.install("codexSideList", codexSideList);
if (typeof computeIdentity === "function") computeIdentity = HookPipeline.install("computeIdentity", computeIdentity);
if (typeof computeScore === "function") computeScore = HookPipeline.install("computeScore", computeScore);
if (typeof consequenceTail === "function") consequenceTail = HookPipeline.install("consequenceTail", consequenceTail);
if (typeof depthLine === "function") depthLine = HookPipeline.install("depthLine", depthLine);
if (typeof echoReference === "function") echoReference = HookPipeline.install("echoReference", echoReference);
if (typeof eventDc === "function") eventDc = HookPipeline.install("eventDc", eventDc);
if (typeof eventOpening === "function") eventOpening = HookPipeline.install("eventOpening", eventOpening);
if (typeof fillSuggestion === "function") fillSuggestion = HookPipeline.install("fillSuggestion", fillSuggestion);
if (typeof fillText === "function") fillText = HookPipeline.install("fillText", fillText);
if (typeof guardianFree === "function") guardianFree = HookPipeline.install("guardianFree", guardianFree);
if (typeof guardianOutcome === "function") guardianOutcome = HookPipeline.install("guardianOutcome", guardianOutcome);
if (typeof guardianTrialOutcome === "function") guardianTrialOutcome = HookPipeline.install("guardianTrialOutcome", guardianTrialOutcome);
if (typeof handleFree === "function") handleFree = HookPipeline.install("handleFree", handleFree);
if (typeof init === "function") init = HookPipeline.install("init", init);
if (typeof loadCodex === "function") loadCodex = HookPipeline.install("loadCodex", loadCodex);
if (typeof loadMeta === "function") loadMeta = HookPipeline.install("loadMeta", loadMeta);
if (typeof monsterArt === "function") monsterArt = HookPipeline.install("monsterArt", monsterArt);
if (typeof needsCheck === "function") needsCheck = HookPipeline.install("needsCheck", needsCheck);
if (typeof newRun === "function") newRun = HookPipeline.install("newRun", newRun);
if (typeof npcAnswer === "function") npcAnswer = HookPipeline.install("npcAnswer", npcAnswer);
if (typeof npcArt === "function") npcArt = HookPipeline.install("npcArt", npcArt);
if (typeof npcLineFor === "function") npcLineFor = HookPipeline.install("npcLineFor", npcLineFor);
if (typeof openDrawer === "function") openDrawer = HookPipeline.install("openDrawer", openDrawer);
if (typeof openHallCreate === "function") openHallCreate = HookPipeline.install("openHallCreate", openHallCreate);
if (typeof openQuests === "function") openQuests = HookPipeline.install("openQuests", openQuests);
if (typeof outcomeForIntent === "function") outcomeForIntent = HookPipeline.install("outcomeForIntent", outcomeForIntent);
if (typeof presentGuardian === "function") presentGuardian = HookPipeline.install("presentGuardian", presentGuardian);
if (typeof presentInterlude === "function") presentInterlude = HookPipeline.install("presentInterlude", presentInterlude);
if (typeof prevConsequence === "function") prevConsequence = HookPipeline.install("prevConsequence", prevConsequence);
if (typeof pushStory === "function") pushStory = HookPipeline.install("pushStory", pushStory);
if (typeof queueChain === "function") queueChain = HookPipeline.install("queueChain", queueChain);
if (typeof recapActorArt === "function") recapActorArt = HookPipeline.install("recapActorArt", recapActorArt);
if (typeof recordEcho === "function") recordEcho = HookPipeline.install("recordEcho", recordEcho);
if (typeof rememberScene === "function") rememberScene = HookPipeline.install("rememberScene", rememberScene);
if (typeof renderDev === "function") renderDev = HookPipeline.install("renderDev", renderDev);
if (typeof renderDialogue === "function") renderDialogue = HookPipeline.install("renderDialogue", renderDialogue);
if (typeof renderEventChoices === "function") renderEventChoices = HookPipeline.install("renderEventChoices", renderEventChoices);
if (typeof renderGuardianChoices === "function") renderGuardianChoices = HookPipeline.install("renderGuardianChoices", renderGuardianChoices);
if (typeof renderManual === "function") renderManual = HookPipeline.install("renderManual", renderManual);
if (typeof renderStory === "function") renderStory = HookPipeline.install("renderStory", renderStory);
if (typeof renderSuggestionCards === "function") renderSuggestionCards = HookPipeline.install("renderSuggestionCards", renderSuggestionCards);
if (typeof saveGame === "function") saveGame = HookPipeline.install("saveGame", saveGame);
if (typeof sceneRouteIntent === "function") sceneRouteIntent = HookPipeline.install("sceneRouteIntent", sceneRouteIntent);
if (typeof showContinue === "function") showContinue = HookPipeline.install("showContinue", showContinue);
if (typeof showHallHome === "function") showHallHome = HookPipeline.install("showHallHome", showHallHome);
if (typeof spawnFloaters === "function") spawnFloaters = HookPipeline.install("spawnFloaters", spawnFloaters);
if (typeof storyAfterCheck === "function") storyAfterCheck = HookPipeline.install("storyAfterCheck", storyAfterCheck);
if (typeof storyFill === "function") storyFill = HookPipeline.install("storyFill", storyFill);
if (typeof suggestionMeta === "function") suggestionMeta = HookPipeline.install("suggestionMeta", suggestionMeta);
if (typeof sysAction === "function") sysAction = HookPipeline.install("sysAction", sysAction);
if (typeof toast === "function") toast = HookPipeline.install("toast", toast);
if (typeof travelerFromSave === "function") travelerFromSave = HookPipeline.install("travelerFromSave", travelerFromSave);
if (typeof updateEndButtons === "function") updateEndButtons = HookPipeline.install("updateEndButtons", updateEndButtons);
if (typeof updateInputState === "function") updateInputState = HookPipeline.install("updateInputState", updateInputState);
