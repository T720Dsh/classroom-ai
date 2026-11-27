"""Original authored responses for the relationship slice; no model or numeric mutation."""
LINES = {
    "li_ming": {"help": "谢啦！这堆练习册终于搬完了，下次换我帮你。",
                "talk": "原来你也喜欢这个！下次课间接着聊。",
                "disrupt": "等等，先别闹了，大家还在忙呢。"},
    "zhang_xue": {"help": "谢谢，有你一起整理，值日安排清楚多了。",
                  "talk": "你的想法我记下了。班级的事情，也想听听你的意见。",
                  "disrupt": "先停一下吧，别让其他同学为难。"},
    "chen_hao": {"help": "配合得不错！器材都收好了，下次一起打球吧。",
                 "talk": "哈哈，和你聊天挺轻松的，感觉又有精神了。",
                 "disrupt": "玩笑可以，别影响别人，咱们换个方式。"},
}

def reaction(npc, action):
    # Called only for a validated, committed rule action. Return detached presentation data.
    return {"npc": npc, "line": LINES[npc][action],
            "expression": "angry" if action == "disrupt" else "happy"}
