// src/components/ai/AiWebGLCanvas.tsx
"use client";

import React, { useEffect, useRef } from "react";
import type { AiOrbState } from "./AiOrbFallback";

interface AiWebGLCanvasProps {
  state: AiOrbState;
  size?: number;
  onUnsupported: () => void;
}

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform float u_intensity;

  void main() {
    vec2 uv = v_uv;
    float dist = length(uv);
    if (dist > 1.0) {
      discard;
    }

    // Proyeksi permukaan bola 3D (Z-normal)
    float z = sqrt(max(0.0, 1.0 - dist * dist));
    vec3 normal = normalize(vec3(uv.x, uv.y, z));

    // Gelombang plasma harmonik reaktif
    float t = u_time * (1.2 + u_intensity * 2.4);
    float wave1 = sin(normal.x * 5.0 + t) * cos(normal.y * 5.0 - t * 0.8);
    float wave2 = sin((normal.x + normal.y + normal.z) * 6.5 - t * 1.3);
    float plasma = clamp((wave1 + wave2) * 0.35 + 0.5, 0.0, 1.0);

    // Palet SULO: Navy (#011D58), Flame (#FA4D09), Tangerine (#FC7A0B), Amber (#FF9F03)
    vec3 suloNavy = vec3(0.004, 0.114, 0.345);
    vec3 suloFlame = vec3(0.980, 0.302, 0.035);
    vec3 suloTangerine = vec3(0.988, 0.478, 0.043);
    vec3 suloAmber = vec3(1.000, 0.624, 0.012);

    vec3 coreColor = mix(suloNavy, suloFlame, smoothstep(0.25, 0.72, plasma));
    coreColor = mix(coreColor, suloTangerine, smoothstep(0.58, 0.88, plasma));

    // Efek Fresnel rim lighting di tepi bola 3D
    float fresnel = pow(1.0 - z, 2.4);
    vec3 finalColor = mix(coreColor, suloAmber, fresnel * (0.65 + u_intensity * 0.35));

    // Specular highlight atas-kiri
    vec3 lightDir = normalize(vec3(-0.45, 0.6, 0.75));
    float spec = pow(max(dot(normal, lightDir), 0.0), 14.0);
    finalColor += vec3(1.0, 0.92, 0.75) * spec * 0.45;

    // Anti-aliasing tepi lingkaran
    float alpha = smoothstep(1.0, 0.965, dist);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export default function AiWebGLCanvas({
  state,
  size = 148,
  onUnsupported,
}: AiWebGLCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<AiOrbState>(state);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
    });

    if (!gl) {
      onUnsupported();
      return;
    }

    const compileShader = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader);
        return null;
      }
      return shader;
    };

    const vertexShader = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fragmentShader = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vertexShader || !fragmentShader) {
      onUnsupported();
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      onUnsupported();
      return;
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      onUnsupported();
      return;
    }

    gl.useProgram(program);

    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const positionLocation = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    const timeUniform = gl.getUniformLocation(program, "u_time");
    const intensityUniform = gl.getUniformLocation(program, "u_intensity");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    let rafId = 0;
    const startTime = performance.now();
    let currentIntensity = 0.2;

    const render = (now: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetWidth = Math.floor(size * dpr);
      const targetHeight = Math.floor(size * dpr);

      if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        gl.viewport(0, 0, targetWidth, targetHeight);
      }

      const targetIntensity =
        stateRef.current === "THINKING"
          ? 1.0
          : stateRef.current === "SPEAKING"
          ? 0.75
          : stateRef.current === "ACTION_READY"
          ? 0.6
          : 0.2;

      currentIntensity += (targetIntensity - currentIntensity) * 0.08;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.uniform1f(timeUniform, (now - startTime) * 0.001);
      gl.uniform1f(intensityUniform, currentIntensity);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      gl.deleteBuffer(positionBuffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
    };
  }, [size, onUnsupported]);

  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 rounded-full bg-gradient-to-tr from-sulo-navy/35 via-sulo-flame/30 to-sulo-amber/35 blur-xl"
      />
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        className="relative z-10 rounded-full"
        aria-label="Visualisasi 3D SULO AI Orb"
      />
    </div>
  );
}