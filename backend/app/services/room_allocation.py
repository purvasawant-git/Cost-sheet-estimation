from typing import Dict, Any

def allocate_group_rooms(count: int, mode: str = "Triple") -> Dict[str, int]:
    """
    Allocate rooms for a single homogenous gender/type group based on PNC room allocation rules.
    Mode: "Single", "Double", "Triple", "Quad"
    Returns count of double, triple, single, quad rooms.
    """
    if count <= 0:
        return {"single": 0, "double": 0, "triple": 0, "quad": 0}
    
    clean_mode = (mode or "Triple").strip().capitalize()
    if "Single" in clean_mode:
        clean_mode = "Single"
    elif "Double" in clean_mode:
        clean_mode = "Double"
    elif "Triple" in clean_mode:
        clean_mode = "Triple"
    elif "Quad" in clean_mode:
        clean_mode = "Quad"

    if clean_mode == "Single":
        return {"single": count, "double": 0, "triple": 0, "quad": 0}

    elif clean_mode == "Double":
        doubles = count // 2
        singles = count % 2
        return {"single": singles, "double": doubles, "triple": 0, "quad": 0}

    elif clean_mode == "Triple":
        remainder = count % 3
        if remainder == 0:
            return {"single": 0, "double": 0, "triple": count // 3, "quad": 0}
        elif remainder == 1:
            # E.g. 4 -> 2 doubles (4 pax). 7 -> 1 triple + 2 doubles (7 pax). 1 -> 1 single
            if count >= 4:
                triples = (count - 4) // 3
                return {"single": 0, "double": 2, "triple": triples, "quad": 0}
            else:
                return {"single": 1, "double": 0, "triple": 0, "quad": 0}
        else: # remainder == 2
            # E.g. 2 -> 1 double. 5 -> 1 triple + 1 double. 8 -> 2 triples + 1 double.
            return {"single": 0, "double": 1, "triple": count // 3, "quad": 0}

    elif clean_mode == "Quad":
        remainder = count % 4
        if remainder == 0:
            return {"single": 0, "double": 0, "triple": 0, "quad": count // 4}
        elif remainder == 1:
            if count >= 5:
                quads = (count - 5) // 4
                return {"single": 0, "double": 1, "triple": 1, "quad": quads}
            else:
                return {"single": 1, "double": 0, "triple": 0, "quad": 0}
        elif remainder == 2:
            return {"single": 0, "double": 1, "triple": 0, "quad": count // 4}
        else: # remainder == 3
            return {"single": 0, "double": 0, "triple": 1, "quad": count // 4}

    return {"single": 0, "double": 0, "triple": 0, "quad": 0}

def allocate_staff_rooms(count: int, default_sharing: str = "Double") -> Dict[str, int]:
    """
    Allocate rooms for faculty / managers / guides.
    """
    return allocate_group_rooms(count, default_sharing)

def calculate_total_room_allocation(
    girls_count: int = 0,
    boys_count: int = 0,
    female_faculty_count: int = 0,
    male_faculty_count: int = 0,
    female_staff_count: int = 0,
    male_staff_count: int = 0,
    tour_managers_count: int = 0,
    local_guides_count: int = 0,
    student_room_type: str = "Triple",
    girls_room_type: str = None,
    boys_room_type: str = None,
    faculty_room_type: str = "Double",
    female_faculty_room_type: str = None,
    male_faculty_room_type: str = None,
    staff_room_type: str = "Single",
    female_staff_room_type: str = None,
    male_staff_room_type: str = None,
    manager_room_type: str = "Single",
    guide_room_type: str = "Single"
) -> Dict[str, Any]:
    """
    Strict gender separation and role segregation room allocation (PNC Logic).
    """
    g_mode = girls_room_type or student_room_type or "Triple"
    b_mode = boys_room_type or student_room_type or "Triple"
    ff_mode = female_faculty_room_type or faculty_room_type or "Double"
    mf_mode = male_faculty_room_type or faculty_room_type or "Double"
    fs_mode = female_staff_room_type or staff_room_type or "Single"
    ms_mode = male_staff_room_type or staff_room_type or "Single"

    # 1. Students (Girls & Boys separated)
    girls_alloc = allocate_group_rooms(girls_count, g_mode)
    boys_alloc = allocate_group_rooms(boys_count, b_mode)
    
    # 2. Faculty (Female & Male separated)
    female_fac_alloc = allocate_group_rooms(female_faculty_count, ff_mode)
    male_fac_alloc = allocate_group_rooms(male_faculty_count, mf_mode)
    
    # 3. Staff (Female & Male separated)
    female_staff_alloc = allocate_group_rooms(female_staff_count, fs_mode)
    male_staff_alloc = allocate_group_rooms(male_staff_count, ms_mode)

    # Legacy support if tour_managers or local_guides passed separately
    managers_alloc = allocate_group_rooms(tour_managers_count, manager_room_type)
    guides_alloc = allocate_group_rooms(local_guides_count, guide_room_type)
    
    total_single = (
        girls_alloc["single"] + boys_alloc["single"] + 
        female_fac_alloc["single"] + male_fac_alloc["single"] + 
        female_staff_alloc["single"] + male_staff_alloc["single"] +
        managers_alloc["single"] + guides_alloc["single"]
    )
    
    total_double = (
        girls_alloc["double"] + boys_alloc["double"] + 
        female_fac_alloc["double"] + male_fac_alloc["double"] + 
        female_staff_alloc["double"] + male_staff_alloc["double"] +
        managers_alloc["double"] + guides_alloc["double"]
    )
    
    total_triple = (
        girls_alloc["triple"] + boys_alloc["triple"] + 
        female_fac_alloc["triple"] + male_fac_alloc["triple"] + 
        female_staff_alloc["triple"] + male_staff_alloc["triple"] +
        managers_alloc["triple"] + guides_alloc["triple"]
    )
    
    total_quad = (
        girls_alloc["quad"] + boys_alloc["quad"] + 
        female_fac_alloc["quad"] + male_fac_alloc["quad"] + 
        female_staff_alloc["quad"] + male_staff_alloc["quad"] +
        managers_alloc["quad"] + guides_alloc["quad"]
    )
    
    total_rooms = total_single + total_double + total_triple + total_quad

    return {
        "breakdown": {
            "girls": girls_alloc,
            "boys": boys_alloc,
            "female_faculty": female_fac_alloc,
            "male_faculty": male_fac_alloc,
            "female_staff": female_staff_alloc,
            "male_staff": male_staff_alloc,
            "tour_managers": managers_alloc,
            "local_guides": guides_alloc,
        },
        "totals": {
            "single": total_single,
            "double": total_double,
            "triple": total_triple,
            "quad": total_quad,
            "total_rooms": total_rooms
        }
    }
