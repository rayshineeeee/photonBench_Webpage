0:00 · PhotonBench
We built PhotonBench to measure whether image generation models understand the laws of light when they edit a scene.

0:15 · What we tested
Editing models usually get the object right. The hard part is what that object does to the light around it. We tested four things: whether a new sphere casts the right shadow, whether a reflection moves with its object, whether a recolored panel changes the tint on the floor, and whether a model can add light that bounces around a room. We built our own scenes so we could render the expected result for each test.

0:50 · Sphere insertion
We give the editor one of our renders and ask it to add a green sphere on the floor without changing anything else. The model decides where the sphere goes and how big it is. That means there's no single correct image. The right shadow depends on where the model put the sphere.

1:15 · How sphere insertion works
So we score against the model's own choice. We adapted our Project 3 ray tracer to record which object blocks the light at each pixel. After the edit, we find the new sphere by its color. Models pick their own shade of green, so we match each pixel to the nearest color in our palette. Before that fix, a lime-green sphere counted as missing. Since we know the camera and the floor, we can fit the sphere's position and radius to its outline. Then we render that sphere under the original light to get its expected shadow. Nano Banana passed all six shadow checks, FIBO four of five, ImageGen three of six, and FLUX two of four.

2:05 · Mirror reflections
For reflections, we ask the model to move the sphere from blue to yellow. We check placement first, then use intersection over union to score the reflected outline. Here, the sphere moved and the reflection stayed put. Nano Banana got reflections right, at zero point nine five overlap. FIBO moved the sphere in half the scenes, and FLUX never did. Just naming the mirror in the prompt raised ImageGen's score from zero point two to zero point five two.

2:45 · Color spill
For color spill, we ask the model to turn the red panel blue. The red tint on the nearby floor should fade and a blue one should appear. We compare the tint the model adds with our ray-traced reference. This is where models did best. Nano Banana, ImageGen, and FIBO passed all four recolors, and FLUX passed three.

3:10 · Beyond one bounce
We give each editor zero-bounce and one-bounce renders in separate requests and ask it to restore the missing light. We compare where brightness changes against a sixteen-bounce reference. We use spatial correlation instead of color error, because a global color shift can lower color error while lighting the wrong parts of the room. From zero bounces, models scored between zero point five and zero point seven. From one bounce, Nano Banana fell to zero point three nine, and the others to nearly zero.

3:50 · Why we dropped relighting
We also tried asking models to move the light, for example from the front right to behind the objects. Models often put the light somewhere we didn't intend. Here, ImageGen drew a glowing light low in the scene, so its shadows point the right way but run far too long. We couldn't tell a misread prompt from a lighting mistake, so we dropped the task. Still, stronger models redrew the shadows, while FIBO kept almost all of the old one.

4:25 · Results across models
Nano Banana led across our tasks. The gray bar is a fitted color adjustment. It had the lowest color error but a negative correlation, which is why we measure where light goes and how much it changes separately.

4:35 · Conclusion
Local effects like shadows and color spill mostly work. Effects that depend on the rest of the scene, like reflections and multi-bounce light, break. Smaller models barely change the lighting at all. Our scenes are clean renders, and we ran one sample per case. Next, we'd add textures and real photos, run more seeds, and fix relighting by marking the new light position on the image. Benchmarks like ours can also become reinforcement learning environments, where models get feedback on where they put the light.
