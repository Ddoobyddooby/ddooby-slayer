const task = await taskSpace("ART-03b Canvas fallback QA");
console.log({ taskSpaceId: task.spaceId });
const page = task.page("p1");
await page.goto("http://127.0.0.1:5180/");
await page.waitForFunction(() => !!window.ddooby?.game.textures.exists("ink"), undefined, {timeout: 10000});
const result = await page.evaluate(async () => {
  const {game,store} = window.ddooby;
  store.save = () => {};
  const makeInk = game.scene.getScene("boot").makeInk;
  const host = document.createElement("div");
  document.body.append(host);
  const mini = await new Promise(resolve => {
    new game.constructor({
      type: 1, parent: host, width: 200, height: 100, transparent: true,
      scene: { create() {
        makeInk.call(this);
        this.add.image(50,50,"ink","aura").setTint(0xb3001b).setAlpha(0.42);
        this.add.ellipse(150,50,60,60,0xb3001b,0.42);
        this.game.events.once("postrender", () => resolve(this.game));
      }},
    });
  });
  const c = mini.canvas.getContext("2d");
  const aura = [...c.getImageData(50,50,1,1).data];
  const reference = [...c.getImageData(150,50,1,1).data];
  const result = {type: mini.renderer.type,aura,reference};
  mini.destroy(true);
  return result;
});
console.log(JSON.stringify(result));
