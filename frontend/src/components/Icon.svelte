<script lang="ts">
  import { iconMarkup } from '../lib/icons';

  let { name, size = 16, class: className = '' }: {
    name: string;
    size?: number;
    class?: string;
  } = $props();
</script>

<span data-icon={name} class={["sk-icon", className]} aria-hidden="true" style="display:inline-flex;flex:none;line-height:0">
  {@html iconMarkup(name, size)}
</span>
