import pytest
from app.services.room_allocation import allocate_group_rooms, allocate_staff_rooms, calculate_total_room_allocation

def test_allocate_group_rooms_triple():
    # 0 pax
    assert allocate_group_rooms(0, "Triple") == {"single": 0, "double": 0, "triple": 0, "quad": 0}
    # 3 pax: 1 triple
    assert allocate_group_rooms(3, "Triple") == {"single": 0, "double": 0, "triple": 1, "quad": 0}
    # 4 pax: 2 doubles
    assert allocate_group_rooms(4, "Triple") == {"single": 0, "double": 2, "triple": 0, "quad": 0}
    # 5 pax: 1 triple + 1 double
    assert allocate_group_rooms(5, "Triple") == {"single": 0, "double": 1, "triple": 1, "quad": 0}
    # 6 pax: 2 triples
    assert allocate_group_rooms(6, "Triple") == {"single": 0, "double": 0, "triple": 2, "quad": 0}
    # 7 pax: 1 triple + 2 doubles
    assert allocate_group_rooms(7, "Triple") == {"single": 0, "double": 2, "triple": 1, "quad": 0}
    # 25 pax: remainder 1 -> (25-4)//3 = 7 triples + 2 doubles (7*3 + 2*2 = 25)
    res25 = allocate_group_rooms(25, "Triple")
    assert res25["triple"] == 7
    assert res25["double"] == 2
    assert (res25["triple"] * 3 + res25["double"] * 2) == 25

def test_allocate_group_rooms_quad():
    # 4 pax: 1 quad
    assert allocate_group_rooms(4, "Quad") == {"single": 0, "double": 0, "triple": 0, "quad": 1}
    # 6 pax: 1 quad + 1 double
    assert allocate_group_rooms(6, "Quad") == {"single": 0, "double": 1, "triple": 0, "quad": 1}
    # 7 pax: 1 quad + 1 triple
    assert allocate_group_rooms(7, "Quad") == {"single": 0, "double": 0, "triple": 1, "quad": 1}

def test_staff_room_allocation():
    # 2 female faculty: 1 double
    assert allocate_staff_rooms(2, "Double") == {"single": 0, "double": 1, "triple": 0, "quad": 0}
    # 3 male faculty: 1 double + 1 single
    assert allocate_staff_rooms(3, "Double") == {"single": 1, "double": 1, "triple": 0, "quad": 0}
    # 2 tour managers single
    assert allocate_staff_rooms(2, "Single") == {"single": 2, "double": 0, "triple": 0, "quad": 0}

def test_total_room_allocation_strict_separation():
    result = calculate_total_room_allocation(
        girls_count=25,
        boys_count=25,
        female_faculty_count=2,
        male_faculty_count=2,
        tour_managers_count=2,
        local_guides_count=1,
        student_room_type="Triple",
        manager_room_type="Single",
        guide_room_type="Single"
    )
    totals = result["totals"]
    # Girls: 7 triples + 2 doubles = 9 rooms
    # Boys: 7 triples + 2 doubles = 9 rooms
    # Female faculty: 1 double
    # Male faculty: 1 double
    # Managers: 2 singles
    # Guides: 1 single
    assert totals["triple"] == 14
    assert totals["double"] == 6
    assert totals["single"] == 3
    assert totals["total_rooms"] == 23
