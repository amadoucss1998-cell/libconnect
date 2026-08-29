import { NextRequest, NextResponse } from 'next/server'

// Wan2.1 T2V workflow for ComfyUI (requires WanVideo custom nodes)
function buildWanWorkflow(prompt: string, negativePrompt: string, width: number, height: number, frames: number) {
  return {
    "1": {
      "inputs": { "model": "wan2.1_t2v_14B_fp8.safetensors", "base_precision": "fp8_e4m3fn", "quantization": "disabled" },
      "class_type": "WanVideoModelLoader"
    },
    "2": {
      "inputs": { "vae": "wan_2.1_vae.safetensors" },
      "class_type": "WanVideoVAELoader"
    },
    "3": {
      "inputs": { "model_name": "umt5-xxl-enc-bf16.safetensors", "precision": "bf16" },
      "class_type": "DownloadAndLoadWanVideoT5TextEncoder"
    },
    "4": {
      "inputs": {
        "positive_prompt": prompt,
        "negative_prompt": negativePrompt || "low quality, blurry, distorted, deformed",
        "t5xxl": ["3", 0]
      },
      "class_type": "WanVideoTextEncode"
    },
    "5": {
      "inputs": {
        "model": ["1", 0],
        "conditioning": ["4", 0],
        "noise_seed": Math.floor(Math.random() * 2147483647),
        "steps": 30,
        "cfg": 6,
        "shift": 8,
        "scheduler": "dpm++",
        "riflex_freq_index": 0,
        "force_offload": true,
        "vae": ["2", 0],
        "width": width,
        "height": height,
        "num_frames": frames
      },
      "class_type": "WanVideoSampler"
    },
    "6": {
      "inputs": { "samples": ["5", 0], "vae": ["2", 0] },
      "class_type": "WanVideoVAEDecode"
    },
    "7": {
      "inputs": {
        "images": ["6", 0],
        "frame_rate": 16,
        "loop_count": 0,
        "filename_prefix": "wan_studio",
        "format": "video/h264-mp4",
        "pix_fmt": "yuv420p",
        "crf": 23,
        "save_metadata": false,
        "pingpong": false,
        "save_output": true
      },
      "class_type": "VHS_VideoCombine"
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { comfyUrl, action, ...rest } = body

    if (!comfyUrl) {
      return NextResponse.json({ error: 'comfyUrl is required' }, { status: 400 })
    }

    const base = comfyUrl.replace(/\/$/, '')

    if (action === 'queue') {
      const { prompt, negativePrompt, width = 832, height = 480, frames = 81 } = rest
      const workflow = buildWanWorkflow(prompt, negativePrompt, width, height, frames)
      const res = await fetch(`${base}/prompt`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: workflow }),
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) return NextResponse.json({ error: `ComfyUI error: ${res.status}` }, { status: res.status })
      const data = await res.json()
      return NextResponse.json(data)
    }

    if (action === 'status') {
      const { promptId } = rest
      const res = await fetch(`${base}/history/${promptId}`, { signal: AbortSignal.timeout(10000) })
      if (!res.ok) return NextResponse.json({ error: `ComfyUI error: ${res.status}` }, { status: res.status })
      const data = await res.json()
      const entry = data[promptId]
      if (!entry) return NextResponse.json({ status: 'pending' })

      const outputs = entry.outputs
      const videoNode = outputs && Object.values(outputs).find((o: any) => o.gifs?.length || o.videos?.length)
      if (videoNode) {
        const file = (videoNode as any).gifs?.[0] || (videoNode as any).videos?.[0]
        const videoUrl = `${base}/view?filename=${encodeURIComponent(file.filename)}&type=${file.type || 'output'}&subfolder=${file.subfolder || ''}`
        return NextResponse.json({ status: 'done', videoUrl })
      }

      const running = entry.status?.status_str
      return NextResponse.json({ status: running === 'error' ? 'failed' : 'generating' })
    }

    return NextResponse.json({ error: 'unknown action' }, { status: 400 })
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'proxy error' }, { status: 500 })
  }
}
