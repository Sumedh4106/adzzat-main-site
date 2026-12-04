/**
 * One place that registers the GSAP plugins the app uses, so every module
 * imports a ready instance instead of registering (or forgetting to) on its
 * own. Import from here, not from 'gsap' directly.
 *
 *   ScrollTrigger  scroll-linked timelines, pinning, velocity
 *   Flip           animates layout changes (filtering, grid ↔ list)
 *   SplitText      splits headings into lines for masked reveals
 *   useGSAP        React hook: scopes selectors and reverts every tween and
 *                  trigger it created when the component unmounts
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';
import { SplitText } from 'gsap/SplitText';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(ScrollTrigger, Flip, SplitText, useGSAP);

export { gsap, ScrollTrigger, Flip, SplitText, useGSAP };
